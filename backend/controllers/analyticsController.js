const Student = require('../models/Student');
const Officer = require('../models/Officer');
const Department = require('../models/Department');
const ExaminationHall = require('../models/ExaminationHall');
const Examination = require('../models/Examination');
const SeatingPlan = require('../models/SeatingPlan');
const SeatAllocation = require('../models/SeatAllocation');
const AuditLog = require('../models/AuditLog');
const { findAllTimetableConflicts } = require('../services/clashDetectionService');

exports.getDashboardAnalytics = async (req, res, next) => {
  try {
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    const [
      totalStudents,
      totalOfficers,
      totalDepartments,
      totalHalls,
      availableHalls,
      totalExaminations,
      upcomingExaminations,
      publishedPlans,
      lockedPlans,
      pendingPlans,
      totalAllocatedSeats,
      deptDistribution,
      planStatusBreakdown,
      hallUtilization,
      timetableConflicts,
      recentExams,
    ] = await Promise.all([
      Student.countDocuments({ isActive: true }),
      Officer.countDocuments({ isActive: true }),
      Department.countDocuments({ isActive: true }),
      ExaminationHall.countDocuments(),
      ExaminationHall.countDocuments({ isAvailable: true }),
      Examination.countDocuments({ status: { $ne: 'cancelled' } }),
      Examination.countDocuments({ examDate: { $gte: todayStart }, status: 'scheduled' }),
      SeatingPlan.countDocuments({ status: 'published' }),
      SeatingPlan.countDocuments({ status: 'locked' }),
      SeatingPlan.countDocuments({ status: { $in: ['draft', 'generated', 'reviewed'] } }),
      SeatAllocation.countDocuments(),
      Student.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'departments',
            localField: '_id',
            foreignField: '_id',
            as: 'dept',
          },
        },
        { $unwind: '$dept' },
        {
          $project: {
            _id: 0,
            departmentId: '$dept._id',
            code: '$dept.code',
            name: '$dept.name',
            students: '$count',
          },
        },
        { $sort: { code: 1 } },
      ]),
      SeatingPlan.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $project: { _id: 0, status: '$_id', count: 1 } },
      ]),
      ExaminationHall.aggregate([
        {
          $lookup: {
            from: 'seatallocations',
            localField: '_id',
            foreignField: 'hall',
            as: 'allocs',
          },
        },
        {
          $project: {
            _id: 1,
            hallNumber: 1,
            hallName: 1,
            totalCapacity: 1,
            isAvailable: 1,
            totalAssignments: { $size: '$allocs' },
          },
        },
        { $sort: { hallNumber: 1 } },
      ]),
      findAllTimetableConflicts(),
      Examination.find({ status: { $ne: 'cancelled' } })
        .populate('subject', 'name code')
        .populate('eligibleDepartments', 'code')
        .sort({ examDate: 1, startTime: 1 })
        .limit(6),
    ]);

    const publishedOrLockedPlans = publishedPlans + lockedPlans;

    res.json({
      success: true,
      data: {
        summary: {
          totalStudents,
          totalOfficers,
          totalDepartments,
          totalHalls,
          availableHalls,
          totalExaminations,
          upcomingExaminations,
          publishedPlans: publishedOrLockedPlans,
          lockedPlans,
          pendingPlans,
          totalAllocatedSeats,
          timetableConflicts: timetableConflicts.length,
        },
        charts: {
          departmentDistribution: deptDistribution,
          planStatusBreakdown,
          hallUtilization,
        },
        timetableConflicts,
        recentExaminations: recentExams,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getReportsOverview = async (req, res, next) => {
  try {
    const [plans, hallCapacity, deptDistribution, conflicts] = await Promise.all([
      SeatingPlan.find()
        .populate({
          path: 'examination',
          populate: [
            { path: 'subject', select: 'name code' },
            { path: 'semester', select: 'name' },
            { path: 'eligibleDepartments', select: 'name code' },
          ],
        })
        .populate('halls', 'hallNumber hallName totalCapacity')
        .populate('unallocatedStudents', 'fullName rollNumber department')
        .sort({ updatedAt: -1 }),
      ExaminationHall.find()
        .populate('building', 'name code')
        .populate('floor', 'floorNumber label')
        .sort({ hallNumber: 1 }),
      Student.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'departments',
            localField: '_id',
            foreignField: '_id',
            as: 'dept',
          },
        },
        { $unwind: '$dept' },
        { $project: { _id: 0, code: '$dept.code', name: '$dept.name', count: 1 } },
        { $sort: { code: 1 } },
      ]),
      findAllTimetableConflicts(),
    ]);

    res.json({
      success: true,
      data: {
        examinationPlans: plans,
        hallCapacity,
        departmentDistribution: deptDistribution,
        timetableConflicts: conflicts,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getAuditLogs = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = {};
    if (req.query.entityType) filter.entityType = req.query.entityType;
    if (req.query.action) filter.action = new RegExp(req.query.action.trim(), 'i');
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ description: rx }, { userName: rx }, { action: rx }];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
};
