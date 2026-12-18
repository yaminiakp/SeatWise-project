const Examination = require('../models/Examination');
const Student = require('../models/Student');

/**
 * Convert "HH:mm" string to minutes since midnight.
 */
function timeToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Check if two time intervals [startA, endA) and [startB, endB) overlap.
 */
function timesOverlap(startA, endA, startB, endB) {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  return a1 < b2 && b1 < a2;
}

/**
 * Normalize a date value into UTC day start/end bounds for reliable date matching.
 */
function getDayBounds(dateInput) {
  const d = new Date(dateInput);
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
  return { start, end };
}

/**
 * Detect timetable clashes for a candidate examination schedule.
 * Compares date, actual time intervals, and eligible student intersections.
 */
async function detectExaminationClashes({
  examDate,
  startTime,
  endTime,
  semester,
  academicYear,
  eligibleDepartments,
  excludeExamId = null,
}) {
  const { start, end } = getDayBounds(examDate);

  const query = {
    examDate: { $gte: start, $lte: end },
    status: { $ne: 'cancelled' },
    academicYear,
    semester,
  };

  if (excludeExamId) {
    query._id = { $ne: excludeExamId };
  }

  const sameDayExams = await Examination.find(query)
    .populate('subject', 'name code')
    .populate('eligibleDepartments', 'name code');

  const deptSet = new Set(eligibleDepartments.map((d) => String(d)));
  const conflicts = [];

  for (const existing of sameDayExams) {
    if (!timesOverlap(startTime, endTime, existing.startTime, existing.endTime)) {
      continue;
    }

    const overlappingDeptIds = existing.eligibleDepartments
      .filter((d) => deptSet.has(String(d._id)))
      .map((d) => d._id);

    if (overlappingDeptIds.length === 0) {
      continue;
    }

    const affectedStudents = await Student.find({
      isActive: true,
      academicYear,
      semester,
      department: { $in: overlappingDeptIds },
    })
      .select('fullName rollNumber department')
      .populate('department', 'name code')
      .sort({ rollNumber: 1 })
      .limit(50);

    const totalAffectedCount = await Student.countDocuments({
      isActive: true,
      academicYear,
      semester,
      department: { $in: overlappingDeptIds },
    });

    // Even if no students are enrolled yet in those departments, overlapping departments
    // for the same semester & year represent a scheduling clash for that cohort.
    conflicts.push({
      conflictingExamId: existing._id,
      examName: existing.examName,
      subject: existing.subject,
      examDate: existing.examDate,
      startTime: existing.startTime,
      endTime: existing.endTime,
      overlappingDepartments: existing.eligibleDepartments.filter((d) =>
        deptSet.has(String(d._id))
      ),
      totalAffectedStudents: totalAffectedCount,
      affectedStudents,
    });
  }

  return {
    hasClash: conflicts.length > 0,
    conflicts,
  };
}

/**
 * Scan all active/scheduled examinations to produce a timetable conflict report.
 */
async function findAllTimetableConflicts() {
  const exams = await Examination.find({ status: { $ne: 'cancelled' } })
    .populate('subject', 'name code')
    .populate('semester', 'name number')
    .populate('academicYear', 'name')
    .populate('eligibleDepartments', 'name code')
    .sort({ examDate: 1, startTime: 1 });

  const conflicts = [];

  for (let i = 0; i < exams.length; i += 1) {
    for (let j = i + 1; j < exams.length; j += 1) {
      const a = exams[i];
      const b = exams[j];

      const dateA = new Date(a.examDate).toISOString().slice(0, 10);
      const dateB = new Date(b.examDate).toISOString().slice(0, 10);

      if (dateA !== dateB) continue;
      if (String(a.academicYear?._id) !== String(b.academicYear?._id)) continue;
      if (String(a.semester?._id) !== String(b.semester?._id)) continue;
      if (!timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) continue;

      const deptSetA = new Set(a.eligibleDepartments.map((d) => String(d._id)));
      const sharedDepts = b.eligibleDepartments.filter((d) =>
        deptSetA.has(String(d._id))
      );

      if (sharedDepts.length > 0) {
        const affectedCount = await Student.countDocuments({
          isActive: true,
          academicYear: a.academicYear._id,
          semester: a.semester._id,
          department: { $in: sharedDepts.map((d) => d._id) },
        });

        conflicts.push({
          examA: {
            _id: a._id,
            examName: a.examName,
            subject: a.subject,
            examDate: a.examDate,
            startTime: a.startTime,
            endTime: a.endTime,
          },
          examB: {
            _id: b._id,
            examName: b.examName,
            subject: b.subject,
            examDate: b.examDate,
            startTime: b.startTime,
            endTime: b.endTime,
          },
          sharedDepartments: sharedDepts,
          affectedStudentsCount: affectedCount,
        });
      }
    }
  }

  return conflicts;
}

module.exports = {
  timeToMinutes,
  timesOverlap,
  getDayBounds,
  detectExaminationClashes,
  findAllTimetableConflicts,
};
