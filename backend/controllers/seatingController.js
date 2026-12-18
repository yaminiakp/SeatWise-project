const Examination = require('../models/Examination');
const SeatingPlan = require('../models/SeatingPlan');
const SeatAllocation = require('../models/SeatAllocation');
const { generateSeatingSchema, swapSeatsSchema } = require('../validators/schemas');
const {
  generateSeatingPlanForExam,
  validateSeatingPlan,
  swapSeatsInPlan,
} = require('../services/seatAllocationService');
const {
  streamSeatingChartPdf,
  streamSeatingExcel,
  buildSeatingCsv,
} = require('../services/exportService');
const { logAudit } = require('../utils/auditLogger');

exports.getAllSeatingPlans = async (req, res, next) => {
  try {
    const plans = await SeatingPlan.find()
      .populate({
        path: 'examination',
        populate: [
          { path: 'subject', select: 'name code' },
          { path: 'semester', select: 'name number' },
          { path: 'academicYear', select: 'name' },
          { path: 'eligibleDepartments', select: 'name code' },
        ],
      })
      .populate('halls', 'hallName hallNumber rows columns totalCapacity')
      .populate('publishedBy', 'name email')
      .populate('lockedBy', 'name email')
      .sort({ updatedAt: -1 });

    res.json({ success: true, data: plans });
  } catch (err) {
    next(err);
  }
};

exports.getSeatingPlanByExam = async (req, res, next) => {
  try {
    const exam = await Examination.findById(req.params.examId)
      .populate('subject', 'name code')
      .populate('semester', 'name number')
      .populate('academicYear', 'name')
      .populate('eligibleDepartments', 'name code');

    if (!exam) {
      return res.status(404).json({ success: false, message: 'Examination not found' });
    }

    const plan = await SeatingPlan.findOne({ examination: exam._id })
      .populate({
        path: 'halls',
        populate: [
          { path: 'building', select: 'name code' },
          { path: 'floor', select: 'floorNumber label' },
        ],
      })
      .populate('unallocatedStudents', 'fullName rollNumber department')
      .populate('generatedBy', 'name')
      .populate('reviewedBy', 'name')
      .populate('publishedBy', 'name')
      .populate('lockedBy', 'name');

    if (!plan) {
      return res.json({
        success: true,
        data: { examination: exam, plan: null, allocations: [], conflictSeatIds: [] },
      });
    }

    const allocations = await SeatAllocation.find({ seatingPlan: plan._id })
      .populate('student', 'fullName rollNumber email year')
      .populate('department', 'name code')
      .populate('hall', 'hallName hallNumber rows columns')
      .sort({ hall: 1, row: 1, column: 1 });

    const validation = await validateSeatingPlan(plan._id);

    res.json({
      success: true,
      data: {
        examination: exam,
        plan,
        allocations,
        validation,
        conflictSeatIds: validation.conflictSeatIds,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.generateSeatingPlan = async (req, res, next) => {
  try {
    const { hallIds } = generateSeatingSchema.parse(req.body);
    const result = await generateSeatingPlanForExam({
      examinationId: req.params.examId,
      hallIds,
      userId: req.user._id,
    });

    if (!result.generated) {
      return res.status(422).json({
        success: false,
        reason: result.reason,
        message: result.message,
        stats: result.stats,
      });
    }

    await logAudit({
      user: req.user,
      action: 'SEATING_PLAN_GENERATED',
      entityType: 'SeatingPlan',
      entityId: result.planId,
      description: result.message,
      metadata: result.stats,
    });

    res.json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

exports.validatePlan = async (req, res, next) => {
  try {
    const validation = await validateSeatingPlan(req.params.planId);
    res.json({ success: true, data: validation });
  } catch (err) {
    next(err);
  }
};

exports.swapSeats = async (req, res, next) => {
  try {
    const payload = swapSeatsSchema.parse(req.body);
    const result = await swapSeatsInPlan({
      seatingPlanId: req.params.planId,
      ...payload,
    });

    if (!result.swapped) {
      return res.status(409).json({
        success: false,
        message: result.message,
        conflicts: result.conflicts,
      });
    }

    await logAudit({
      user: req.user,
      action: 'SEAT_SWAPPED',
      entityType: 'SeatingPlan',
      entityId: req.params.planId,
      description: result.message,
    });

    res.json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

exports.reviewSeatingPlan = async (req, res, next) => {
  try {
    const plan = await SeatingPlan.findById(req.params.planId);
    if (!plan) return res.status(404).json({ success: false, message: 'Seating plan not found' });
    if (['published', 'locked'].includes(plan.status)) {
      return res.status(409).json({
        success: false,
        message: `Seating plan is already ${plan.status}.`,
      });
    }

    const validation = await validateSeatingPlan(plan._id);
    if (!validation.isValid) {
      return res.status(422).json({
        success: false,
        message: 'Seating plan failed validation checks and cannot be marked reviewed.',
        validation,
      });
    }

    plan.status = 'reviewed';
    plan.reviewedBy = req.user._id;
    plan.reviewedAt = new Date();
    await plan.save();

    await logAudit({
      user: req.user,
      action: 'SEATING_PLAN_REVIEWED',
      entityType: 'SeatingPlan',
      entityId: plan._id,
      description: `Marked seating plan ${plan._id} as reviewed.`,
    });

    res.json({ success: true, message: 'Seating plan marked as reviewed.', data: plan });
  } catch (err) {
    next(err);
  }
};

exports.publishSeatingPlan = async (req, res, next) => {
  try {
    const plan = await SeatingPlan.findById(req.params.planId);
    if (!plan) return res.status(404).json({ success: false, message: 'Seating plan not found' });

    if (plan.status === 'locked') {
      return res.status(409).json({
        success: false,
        message: 'Seating plan is already published and locked.',
      });
    }

    const validation = await validateSeatingPlan(plan._id);
    if (!validation.isValid) {
      return res.status(422).json({
        success: false,
        message: 'Cannot publish seating plan until all validation checks pass.',
        validation,
      });
    }

    plan.status = 'published';
    plan.publishedBy = req.user._id;
    plan.publishedAt = new Date();
    if (!plan.reviewedBy) {
      plan.reviewedBy = req.user._id;
      plan.reviewedAt = new Date();
    }
    await plan.save();

    await logAudit({
      user: req.user,
      action: 'SEATING_PLAN_PUBLISHED',
      entityType: 'SeatingPlan',
      entityId: plan._id,
      description: `Published seating plan for examination ${plan.examination}.`,
    });

    res.json({
      success: true,
      message: 'Seating plan published successfully.',
      data: plan,
    });
  } catch (err) {
    next(err);
  }
};

exports.lockSeatingPlan = async (req, res, next) => {
  try {
    const plan = await SeatingPlan.findById(req.params.planId);
    if (!plan) return res.status(404).json({ success: false, message: 'Seating plan not found' });

    if (plan.status !== 'published') {
      return res.status(400).json({
        success: false,
        message: 'Only a published seating plan can be locked.',
      });
    }

    plan.status = 'locked';
    plan.lockedBy = req.user._id;
    plan.lockedAt = new Date();
    await plan.save();

    await logAudit({
      user: req.user,
      action: 'SEATING_PLAN_LOCKED',
      entityType: 'SeatingPlan',
      entityId: plan._id,
      description: `Locked published seating plan ${plan._id}.`,
    });

    res.json({
      success: true,
      message: 'Seating plan is now locked against modifications.',
      data: plan,
    });
  } catch (err) {
    next(err);
  }
};

exports.unlockSeatingPlan = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || reason.trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Administrative unlock reason (minimum 5 characters) is required.',
      });
    }

    const plan = await SeatingPlan.findById(req.params.planId);
    if (!plan) return res.status(404).json({ success: false, message: 'Seating plan not found' });

    plan.status = 'reviewed';
    plan.unlockReason = reason.trim();
    await plan.save();

    await logAudit({
      user: req.user,
      action: 'SEATING_PLAN_UNLOCKED',
      entityType: 'SeatingPlan',
      entityId: plan._id,
      description: `Super Admin unlocked seating plan ${plan._id}. Reason: ${reason.trim()}`,
      metadata: { reason: reason.trim() },
    });

    res.json({
      success: true,
      message: 'Seating plan unlocked to reviewed state with audit record.',
      data: plan,
    });
  } catch (err) {
    next(err);
  }
};

async function loadExportPayload(examId) {
  const exam = await Examination.findById(examId)
    .populate('subject', 'name code')
    .populate('semester', 'name number')
    .populate('academicYear', 'name');
  if (!exam) {
    const err = new Error('Examination not found');
    err.statusCode = 404;
    throw err;
  }

  const plan = await SeatingPlan.findOne({ examination: exam._id });
  if (!plan) {
    const err = new Error('No seating plan found for this examination');
    err.statusCode = 404;
    throw err;
  }

  const allocations = await SeatAllocation.find({ seatingPlan: plan._id })
    .populate('student', 'fullName rollNumber')
    .populate('department', 'name code')
    .populate({
      path: 'hall',
      populate: [
        { path: 'building', select: 'name code' },
        { path: 'floor', select: 'floorNumber label' },
      ],
    })
    .sort({ hall: 1, row: 1, column: 1 });

  return { exam, plan, allocations };
}

exports.exportSeatingPdf = async (req, res, next) => {
  try {
    const payload = await loadExportPayload(req.params.examId);
    streamSeatingChartPdf(res, payload);
  } catch (err) {
    next(err);
  }
};

exports.exportSeatingExcel = async (req, res, next) => {
  try {
    const payload = await loadExportPayload(req.params.examId);
    await streamSeatingExcel(res, payload);
  } catch (err) {
    next(err);
  }
};

exports.exportSeatingCsv = async (req, res, next) => {
  try {
    const { exam, allocations } = await loadExportPayload(req.params.examId);
    const csv = buildSeatingCsv(allocations);
    const filename = `SeatWise_Report_${exam.subject?.code || 'EXAM'}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
};
