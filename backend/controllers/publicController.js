const Student = require('../models/Student');
const Department = require('../models/Department');
const ExaminationHall = require('../models/ExaminationHall');
const Examination = require('../models/Examination');
const SeatingPlan = require('../models/SeatingPlan');
const SeatAllocation = require('../models/SeatAllocation');

exports.getPublicStats = async (req, res, next) => {
  try {
    const [totalDepartments, totalHalls, totalExams, publishedPlans] = await Promise.all([
      Department.countDocuments({ isActive: true }),
      ExaminationHall.countDocuments({ isAvailable: true }),
      Examination.countDocuments({ status: { $ne: 'cancelled' } }),
      SeatingPlan.countDocuments({ status: { $in: ['published', 'locked'] } }),
    ]);

    res.json({
      success: true,
      data: {
        totalDepartments,
        totalHalls,
        totalExams,
        publishedPlans,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Public roll number lookup — ONLY returns published/locked seating details.
 * Never exposes private student contact info or unpublished seating plans.
 */
exports.lookupSeatByRollNumber = async (req, res, next) => {
  try {
    const rawRoll = (req.query.rollNumber || req.params.rollNumber || '').trim().toUpperCase();
    if (!rawRoll || rawRoll.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid student roll number.',
      });
    }

    const student = await Student.findOne({ rollNumber: rawRoll, isActive: true })
      .select('fullName rollNumber department semester academicYear')
      .populate('department', 'name code')
      .populate('semester', 'name number')
      .populate('academicYear', 'name');

    if (!student) {
      return res.status(404).json({
        success: false,
        message: `No student record found for roll number "${rawRoll}".`,
      });
    }

    const publishedPlans = await SeatingPlan.find({
      status: { $in: ['published', 'locked'] },
    }).select('_id status publishedAt');

    const publishedPlanIds = publishedPlans.map((p) => p._id);

    const allocations = await SeatAllocation.find({
      student: student._id,
      seatingPlan: { $in: publishedPlanIds },
    })
      .populate({
        path: 'examination',
        select: 'examName examDate startTime endTime subject status',
        populate: { path: 'subject', select: 'name code' },
      })
      .populate({
        path: 'hall',
        select: 'hallName hallNumber building floor',
        populate: [
          { path: 'building', select: 'name code location' },
          { path: 'floor', select: 'floorNumber label' },
        ],
      })
      .populate('seatingPlan', 'status publishedAt');

    const validAllocations = allocations
      .filter((a) => a.examination && a.examination.status !== 'cancelled')
      .sort((a, b) => new Date(a.examination.examDate) - new Date(b.examination.examDate));

    if (validAllocations.length === 0) {
      return res.json({
        success: true,
        data: {
          student: {
            fullName: student.fullName,
            rollNumber: student.rollNumber,
            department: student.department,
          },
          allocations: [],
          message: 'No published examination seating allocation is currently available for this roll number.',
        },
      });
    }

    res.json({
      success: true,
      data: {
        student: {
          fullName: student.fullName,
          rollNumber: student.rollNumber,
          department: student.department,
        },
        allocations: validAllocations.map((a) => ({
          examName: a.examination.examName,
          subject: a.examination.subject,
          examDate: a.examination.examDate,
          startTime: a.examination.startTime,
          endTime: a.examination.endTime,
          building: a.hall?.building,
          floor: a.hall?.floor,
          hallName: a.hall?.hallName,
          hallNumber: a.hall?.hallNumber,
          seatNumber: a.seatNumber,
          planStatus: a.seatingPlan?.status,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};
