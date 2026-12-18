const Examination = require('../models/Examination');
const SeatingPlan = require('../models/SeatingPlan');
const SeatAllocation = require('../models/SeatAllocation');
const Student = require('../models/Student');
const { examinationSchema } = require('../validators/schemas');
const { detectExaminationClashes } = require('../services/clashDetectionService');
const { logAudit } = require('../utils/auditLogger');

exports.getExaminations = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.subject) filter.subject = req.query.subject;
    if (req.query.department) filter.eligibleDepartments = req.query.department;
    if (req.query.semester) filter.semester = req.query.semester;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.date) {
      const d = new Date(req.query.date);
      const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0));
      const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
      filter.examDate = { $gte: start, $lte: end };
    }
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.examName = rx;
    }

    const exams = await Examination.find(filter)
      .populate('academicYear', 'name')
      .populate('semester', 'name number')
      .populate('subject', 'name code')
      .populate('eligibleDepartments', 'name code')
      .sort({ examDate: 1, startTime: 1 });

    // Attach seating plan status and eligible student count
    const examIds = exams.map((e) => e._id);
    const plans = await SeatingPlan.find({ examination: { $in: examIds } }).select(
      'examination status totalEligibleStudents totalAllocated totalUnallocated'
    );
    const planMap = new Map(plans.map((p) => [String(p.examination), p]));

    const enriched = await Promise.all(
      exams.map(async (exam) => {
        const plan = planMap.get(String(exam._id)) || null;
        const eligibleCount = await Student.countDocuments({
          isActive: true,
          academicYear: exam.academicYear?._id,
          semester: exam.semester?._id,
          department: { $in: exam.eligibleDepartments.map((d) => d._id) },
        });
        return {
          ...exam.toObject(),
          seatingPlan: plan,
          eligibleCount,
        };
      })
    );

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
};

exports.getExaminationById = async (req, res, next) => {
  try {
    const exam = await Examination.findById(req.params.id)
      .populate('academicYear', 'name')
      .populate('semester', 'name number')
      .populate('subject', 'name code')
      .populate('eligibleDepartments', 'name code');

    if (!exam) return res.status(404).json({ success: false, message: 'Examination not found' });

    const plan = await SeatingPlan.findOne({ examination: exam._id }).populate(
      'halls',
      'hallName hallNumber totalCapacity'
    );

    const eligibleStudents = await Student.find({
      isActive: true,
      academicYear: exam.academicYear?._id,
      semester: exam.semester?._id,
      department: { $in: exam.eligibleDepartments.map((d) => d._id) },
    })
      .select('fullName rollNumber department')
      .populate('department', 'name code')
      .sort({ rollNumber: 1 });

    res.json({
      success: true,
      data: {
        examination: exam,
        seatingPlan: plan,
        eligibleStudents,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.checkClashes = async (req, res, next) => {
  try {
    const data = examinationSchema.parse(req.body);
    const result = await detectExaminationClashes({
      examDate: data.examDate,
      startTime: data.startTime,
      endTime: data.endTime,
      semester: data.semester,
      academicYear: data.academicYear,
      eligibleDepartments: data.eligibleDepartments,
      excludeExamId: req.body.excludeExamId || null,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

exports.createExamination = async (req, res, next) => {
  try {
    const data = examinationSchema.parse(req.body);

    const clashResult = await detectExaminationClashes({
      examDate: data.examDate,
      startTime: data.startTime,
      endTime: data.endTime,
      semester: data.semester,
      academicYear: data.academicYear,
      eligibleDepartments: data.eligibleDepartments,
    });

    if (clashResult.hasClash) {
      return res.status(409).json({
        success: false,
        message: 'Timetable clash detected! Eligible students have overlapping examinations.',
        clashes: clashResult.conflicts,
      });
    }

    const exam = await Examination.create({
      ...data,
      examDate: new Date(data.examDate),
      createdBy: req.user._id,
    });

    await logAudit({
      user: req.user,
      action: 'EXAMINATION_CREATED',
      entityType: 'Examination',
      entityId: exam._id,
      description: `Scheduled examination "${exam.examName}" on ${new Date(exam.examDate).toISOString().slice(0, 10)} (${exam.startTime}-${exam.endTime}).`,
    });

    const populated = await Examination.findById(exam._id)
      .populate('academicYear', 'name')
      .populate('semester', 'name number')
      .populate('subject', 'name code')
      .populate('eligibleDepartments', 'name code');

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateExamination = async (req, res, next) => {
  try {
    const existing = await Examination.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Examination not found' });

    const plan = await SeatingPlan.findOne({ examination: existing._id });
    if (plan && ['published', 'locked'].includes(plan.status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot edit examination because its seating plan is ${plan.status}.`,
      });
    }

    const data = examinationSchema.parse({
      examName: req.body.examName ?? existing.examName,
      academicYear: req.body.academicYear ?? String(existing.academicYear),
      semester: req.body.semester ?? String(existing.semester),
      subject: req.body.subject ?? String(existing.subject),
      examDate: req.body.examDate ?? existing.examDate.toISOString().slice(0, 10),
      startTime: req.body.startTime ?? existing.startTime,
      endTime: req.body.endTime ?? existing.endTime,
      eligibleDepartments:
        req.body.eligibleDepartments ?? existing.eligibleDepartments.map(String),
      status: req.body.status ?? existing.status,
      instructions: req.body.instructions ?? existing.instructions,
    });

    if (data.status !== 'cancelled') {
      const clashResult = await detectExaminationClashes({
        examDate: data.examDate,
        startTime: data.startTime,
        endTime: data.endTime,
        semester: data.semester,
        academicYear: data.academicYear,
        eligibleDepartments: data.eligibleDepartments,
        excludeExamId: existing._id,
      });

      if (clashResult.hasClash) {
        return res.status(409).json({
          success: false,
          message: 'Timetable clash detected! Cannot update schedule.',
          clashes: clashResult.conflicts,
        });
      }
    }

    Object.assign(existing, data, { examDate: new Date(data.examDate) });
    await existing.save();

    await logAudit({
      user: req.user,
      action: 'EXAMINATION_UPDATED',
      entityType: 'Examination',
      entityId: existing._id,
      description: `Updated examination "${existing.examName}".`,
    });

    const populated = await Examination.findById(existing._id)
      .populate('academicYear', 'name')
      .populate('semester', 'name number')
      .populate('subject', 'name code')
      .populate('eligibleDepartments', 'name code');

    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.deleteExamination = async (req, res, next) => {
  try {
    const exam = await Examination.findById(req.params.id);
    if (!exam) return res.status(404).json({ success: false, message: 'Examination not found' });

    const plan = await SeatingPlan.findOne({ examination: exam._id });
    if (plan && ['published', 'locked'].includes(plan.status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete examination with a ${plan.status} seating plan.`,
      });
    }

    if (plan) {
      await SeatAllocation.deleteMany({ seatingPlan: plan._id });
      await SeatingPlan.findByIdAndDelete(plan._id);
    }
    await Examination.findByIdAndDelete(exam._id);

    await logAudit({
      user: req.user,
      action: 'EXAMINATION_DELETED',
      entityType: 'Examination',
      entityId: exam._id,
      description: `Deleted examination "${exam.examName}".`,
    });

    res.json({ success: true, message: 'Examination deleted' });
  } catch (err) {
    next(err);
  }
};
