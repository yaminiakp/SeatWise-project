const Student = require('../models/Student');
const Examination = require('../models/Examination');
const SeatingPlan = require('../models/SeatingPlan');
const SeatAllocation = require('../models/SeatAllocation');
const { streamHallTicketPdf } = require('../services/exportService');

exports.getStudentPortalData = async (req, res, next) => {
  try {
    const student = await Student.findOne({ user: req.user._id })
      .populate('department', 'name code')
      .populate('branch', 'name code')
      .populate('academicYear', 'name')
      .populate('semester', 'name number');

    if (!student || !student.academicYear || !student.semester || !student.department) {
      return res.status(404).json({
        success: false,
        message: 'Student academic profile is incomplete or not found.',
      });
    }

    // Find examinations matching student's cohort
    const exams = await Examination.find({
      academicYear: student.academicYear._id,
      semester: student.semester._id,
      eligibleDepartments: student.department._id,
      status: { $ne: 'cancelled' },
    })
      .populate('subject', 'name code credits')
      .populate('academicYear', 'name')
      .populate('semester', 'name number')
      .sort({ examDate: 1, startTime: 1 });

    // Only expose PUBLISHED or LOCKED seating allocations
    const publishedPlans = await SeatingPlan.find({
      examination: { $in: exams.map((e) => e._id) },
      status: { $in: ['published', 'locked'] },
    }).select('_id examination status publishedAt');

    const publishedPlanByExam = new Map(
      publishedPlans.map((p) => [String(p.examination), p])
    );

    const allocations = await SeatAllocation.find({
      student: student._id,
      seatingPlan: { $in: publishedPlans.map((p) => p._id) },
    }).populate({
      path: 'hall',
      populate: [
        { path: 'building', select: 'name code location' },
        { path: 'floor', select: 'floorNumber label' },
      ],
    });

    const allocByExam = new Map(allocations.map((a) => [String(a.examination), a]));

    const schedule = exams.map((exam) => {
      const plan = publishedPlanByExam.get(String(exam._id));
      const alloc = allocByExam.get(String(exam._id));
      return {
        examination: exam,
        isPublished: Boolean(plan && alloc),
        planStatus: plan ? plan.status : 'pending',
        seatAllocation: alloc
          ? {
              _id: alloc._id,
              seatNumber: alloc.seatNumber,
              row: alloc.row,
              column: alloc.column,
              hall: alloc.hall,
            }
          : null,
      };
    });

    res.json({
      success: true,
      data: {
        student,
        schedule,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.downloadMyHallTicket = async (req, res, next) => {
  try {
    const student = await Student.findOne({ user: req.user._id })
      .populate('department', 'name code')
      .populate('branch', 'name code');

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found.' });
    }

    const exam = await Examination.findById(req.params.examId)
      .populate('subject', 'name code')
      .populate('academicYear', 'name')
      .populate('semester', 'name number');

    if (!exam) {
      return res.status(404).json({ success: false, message: 'Examination not found.' });
    }

    const plan = await SeatingPlan.findOne({
      examination: exam._id,
      status: { $in: ['published', 'locked'] },
    });

    if (!plan) {
      return res.status(403).json({
        success: false,
        message: 'Hall ticket is not available until the seating plan is published.',
      });
    }

    const allocation = await SeatAllocation.findOne({
      seatingPlan: plan._id,
      student: student._id,
    }).populate({
      path: 'hall',
      populate: [
        { path: 'building', select: 'name code location' },
        { path: 'floor', select: 'floorNumber label' },
      ],
    });

    if (!allocation) {
      return res.status(404).json({
        success: false,
        message: 'No seat allocation found for your roll number in this examination.',
      });
    }

    streamHallTicketPdf(res, {
      student,
      examination: exam,
      hall: allocation.hall,
      seatNumber: allocation.seatNumber,
      row: allocation.row,
      column: allocation.column,
      planStatus: plan.status,
    });
  } catch (err) {
    next(err);
  }
};
