const Examination = require('../models/Examination');
const ExaminationHall = require('../models/ExaminationHall');
const Student = require('../models/Student');
const SeatingPlan = require('../models/SeatingPlan');
const SeatAllocation = require('../models/SeatAllocation');
const { getDayBounds, timesOverlap, detectExaminationClashes } = require('./clashDetectionService');

/**
 * Format seat label from 1-based row and column.
 */
function formatSeatNumber(row, col) {
  return `R${row}-C${col}`;
}

/**
 * Constraint-based backtracking solver for department-separated seating.
 * Ensures no two orthogonally adjacent seats (horizontal or vertical) in the same hall
 * are assigned to students of the same department.
 */
function solveDepartmentSeparatedGrid(halls, deptCountsInput) {
  const totalSeats = halls.reduce((sum, h) => sum + h.rows * h.columns, 0);
  const totalStudents = Object.values(deptCountsInput).reduce((a, b) => a + b, 0);
  const totalBuffers = totalSeats - totalStudents;

  if (totalBuffers < 0) {
    return { solved: false, reason: 'INSUFFICIENT_CAPACITY' };
  }

  // Build flat cell descriptors with links to left/top neighbors inside the same hall
  const cells = [];
  const hallGridOffsets = [];

  for (const hall of halls) {
    const startIdx = cells.length;
    hallGridOffsets.push({
      hallId: String(hall._id),
      rows: hall.rows,
      columns: hall.columns,
      startIdx,
    });

    for (let r = 1; r <= hall.rows; r += 1) {
      for (let c = 1; c <= hall.columns; c += 1) {
        const idx = cells.length;
        const leftIdx = c > 1 ? idx - 1 : -1;
        const topIdx = r > 1 ? idx - hall.columns : -1;
        cells.push({
          hall,
          row: r,
          column: c,
          leftIdx,
          topIdx,
          parity: (r + c) % 2,
        });
      }
    }
  }

  // Theoretical maximum independent set per hall (checkerboard ceiling)
  const maxIndependentSeats = halls.reduce(
    (sum, h) => sum + Math.ceil((h.rows * h.columns) / 2),
    0
  );
  const maxDeptCount = Math.max(0, ...Object.values(deptCountsInput));
  if (maxDeptCount > maxIndependentSeats) {
    return {
      solved: false,
      reason: 'MATHEMATICAL_IMPOSSIBILITY',
      maxIndependentSeats,
      maxDeptCount,
    };
  }

  const deptIds = Object.keys(deptCountsInput).filter((id) => deptCountsInput[id] > 0);
  const remaining = { ...deptCountsInput };
  const assignment = new Array(cells.length).fill(null);
  let remainingBuffers = totalBuffers;
  let remainingStudents = totalStudents;
  let nodesVisited = 0;
  const MAX_NODES = 60000;

  // Quick forward check: ensure no department exceeds half+1 of remaining open slots
  // or violates upper bound on remaining cells
  function isFeasible(nextIdx) {
    const slotsLeft = cells.length - nextIdx;
    if (remainingStudents > slotsLeft) return false;
    // Upper bound on non-adjacent seats in remaining suffix (roughly ceil(slotsLeft/2) + hall boundary slack)
    const maxSingleDeptAllowed = Math.ceil(slotsLeft / 2) + halls.length;
    for (const dId of deptIds) {
      if (remaining[dId] > maxSingleDeptAllowed) {
        return false;
      }
    }
    return true;
  }

  function backtrack(idx) {
    nodesVisited += 1;
    if (nodesVisited > MAX_NODES) return false;
    if (remainingStudents === 0) return true;
    if (idx >= cells.length) return false;
    if (!isFeasible(idx)) return false;

    const cell = cells[idx];
    const leftDept = cell.leftIdx >= 0 ? assignment[cell.leftIdx] : null;
    const topDept = cell.topIdx >= 0 ? assignment[cell.topIdx] : null;

    // Candidate departments sorted by remaining count descending (MRV/most-constrained)
    const candidates = deptIds
      .filter((dId) => remaining[dId] > 0 && dId !== leftDept && dId !== topDept)
      .sort((a, b) => remaining[b] - remaining[a]);

    for (const dId of candidates) {
      assignment[idx] = dId;
      remaining[dId] -= 1;
      remainingStudents -= 1;

      if (backtrack(idx + 1)) return true;

      remainingStudents += 1;
      remaining[dId] += 1;
      assignment[idx] = null;
    }

    // Try leaving seat empty only if buffer seats are available
    if (remainingBuffers > 0) {
      remainingBuffers -= 1;
      assignment[idx] = null;
      if (backtrack(idx + 1)) return true;
      remainingBuffers += 1;
    }

    return false;
  }

  const solved = backtrack(0);
  if (!solved) {
    return {
      solved: false,
      reason: 'NO_VALID_SEATING_FOUND',
      nodesVisited,
    };
  }

  return {
    solved: true,
    cells,
    assignment,
  };
}

/**
 * Generate automatic seating arrangement for an examination across selected halls.
 */
async function generateSeatingPlanForExam({ examinationId, hallIds, userId }) {
  const examination = await Examination.findById(examinationId)
    .populate('subject', 'name code')
    .populate('eligibleDepartments', 'name code');

  if (!examination) {
    const err = new Error('Examination not found');
    err.statusCode = 404;
    throw err;
  }

  if (examination.status === 'cancelled') {
    const err = new Error('Cannot generate seating for a cancelled examination');
    err.statusCode = 400;
    throw err;
  }

  const existingPlan = await SeatingPlan.findOne({ examination: examination._id });
  if (existingPlan && ['published', 'locked'].includes(existingPlan.status)) {
    const err = new Error(
      `Seating plan is already ${existingPlan.status}. Administrative unlock is required before regenerating.`
    );
    err.statusCode = 409;
    throw err;
  }

  // Load selected available halls
  const halls = await ExaminationHall.find({
    _id: { $in: hallIds },
    isAvailable: true,
  })
    .populate('building', 'name code')
    .populate('floor', 'floorNumber label')
    .sort({ hallNumber: 1 });

  if (halls.length !== hallIds.length) {
    const err = new Error('One or more selected halls are unavailable or do not exist');
    err.statusCode = 400;
    throw err;
  }

  // Ensure none of the selected halls are double-booked by another exam at an overlapping time
  const { start, end } = getDayBounds(examination.examDate);
  const sameDayExams = await Examination.find({
    _id: { $ne: examination._id },
    examDate: { $gte: start, $lte: end },
    status: { $ne: 'cancelled' },
  }).select('_id examName startTime endTime');

  const overlappingExamIds = sameDayExams
    .filter((ex) => timesOverlap(examination.startTime, examination.endTime, ex.startTime, ex.endTime))
    .map((ex) => ex._id);

  if (overlappingExamIds.length > 0) {
    const conflictingPlans = await SeatingPlan.find({
      examination: { $in: overlappingExamIds },
      halls: { $in: hallIds },
    }).populate('examination', 'examName startTime endTime');

    if (conflictingPlans.length > 0) {
      const names = conflictingPlans.map((p) => p.examination?.examName).join(', ');
      const err = new Error(
        `Hall booking conflict: one or more selected halls are already assigned to overlapping examination(s): ${names}`
      );
      err.statusCode = 409;
      throw err;
    }
  }

  // Retrieve eligible students
  const eligibleStudents = await Student.find({
    isActive: true,
    academicYear: examination.academicYear,
    semester: examination.semester,
    department: { $in: examination.eligibleDepartments.map((d) => d._id || d) },
  })
    .populate('department', 'name code')
    .sort({ rollNumber: 1 });

  if (eligibleStudents.length === 0) {
    const err = new Error('No eligible active students found for this examination.');
    err.statusCode = 400;
    throw err;
  }

  const totalCapacity = halls.reduce((sum, h) => sum + h.rows * h.columns, 0);

  if (totalCapacity < eligibleStudents.length) {
    const shortage = eligibleStudents.length - totalCapacity;
    return {
      generated: false,
      reason: 'INSUFFICIENT_CAPACITY',
      message: `Insufficient hall capacity. Eligible students: ${eligibleStudents.length}, Selected hall capacity: ${totalCapacity}, Shortage: ${shortage} seats.`,
      stats: {
        totalEligibleStudents: eligibleStudents.length,
        totalCapacity,
        shortage,
        totalAllocated: 0,
        totalUnallocated: eligibleStudents.length,
      },
    };
  }

  // Group eligible students by department ID
  const queuesByDept = {};
  const deptCounts = {};
  for (const student of eligibleStudents) {
    const deptId = String(student.department._id);
    if (!queuesByDept[deptId]) {
      queuesByDept[deptId] = [];
      deptCounts[deptId] = 0;
    }
    queuesByDept[deptId].push(student);
    deptCounts[deptId] += 1;
  }

  const solution = solveDepartmentSeparatedGrid(halls, deptCounts);

  if (!solution.solved) {
    const deptSummary = Object.entries(deptCounts)
      .map(([dId, count]) => {
        const code = queuesByDept[dId][0]?.department?.code || dId;
        return `${code}: ${count}`;
      })
      .join(', ');

    let detailMessage =
      'Unable to generate a valid department-separated seating arrangement without adjacent same-department students.';
    if (solution.reason === 'MATHEMATICAL_IMPOSSIBILITY') {
      detailMessage = `Department separation constraint cannot be satisfied with selected halls (${deptSummary}). Largest department has ${solution.maxDeptCount} students, but selected halls support at most ${solution.maxIndependentSeats} non-adjacent seats for a single department. Please add more hall capacity.`;
    }

    return {
      generated: false,
      reason: solution.reason,
      message: detailMessage,
      stats: {
        totalEligibleStudents: eligibleStudents.length,
        totalCapacity,
        shortage: 0,
        totalAllocated: 0,
        totalUnallocated: eligibleStudents.length,
      },
    };
  }

  // Upsert SeatingPlan and replace previous SeatAllocations cleanly
  let plan = existingPlan;
  if (!plan) {
    plan = new SeatingPlan({ examination: examination._id });
  } else {
    await SeatAllocation.deleteMany({ seatingPlan: plan._id });
  }

  plan.halls = halls.map((h) => h._id);
  plan.totalEligibleStudents = eligibleStudents.length;
  plan.status = 'generated';
  plan.generatedBy = userId;
  plan.generatedAt = new Date();
  plan.reviewedBy = null;
  plan.reviewedAt = null;
  await plan.save();

  // Materialize SeatAllocation records
  const allocationDocs = [];
  const assignedStudentIds = new Set();

  for (let i = 0; i < solution.cells.length; i += 1) {
    const deptId = solution.assignment[i];
    if (!deptId) continue;

    const student = queuesByDept[deptId].shift();
    if (!student) continue;

    const cell = solution.cells[i];
    assignedStudentIds.add(String(student._id));

    allocationDocs.push({
      seatingPlan: plan._id,
      examination: examination._id,
      hall: cell.hall._id,
      student: student._id,
      department: student.department._id,
      row: cell.row,
      column: cell.column,
      seatNumber: formatSeatNumber(cell.row, cell.column),
    });
  }

  await SeatAllocation.insertMany(allocationDocs);

  const unallocated = eligibleStudents.filter((s) => !assignedStudentIds.has(String(s._id)));
  plan.totalAllocated = allocationDocs.length;
  plan.totalUnallocated = unallocated.length;
  plan.unallocatedStudents = unallocated.map((s) => s._id);
  await plan.save();

  const validation = await validateSeatingPlan(plan._id);

  return {
    generated: true,
    planId: plan._id,
    message: `Successfully allocated ${allocationDocs.length} of ${eligibleStudents.length} students across ${halls.length} hall(s) with zero department adjacency conflicts.`,
    stats: {
      totalEligibleStudents: eligibleStudents.length,
      totalCapacity,
      totalAllocated: allocationDocs.length,
      totalUnallocated: unallocated.length,
    },
    validation,
  };
}

/**
 * Validate a seating plan across all academic, capacity, duplicate, and department separation rules.
 */
async function validateSeatingPlan(seatingPlanId) {
  const plan = await SeatingPlan.findById(seatingPlanId)
    .populate({
      path: 'examination',
      populate: [
        { path: 'eligibleDepartments', select: 'name code' },
        { path: 'subject', select: 'name code' },
      ],
    })
    .populate('halls');

  if (!plan || !plan.examination) {
    const err = new Error('Seating plan or linked examination not found');
    err.statusCode = 404;
    throw err;
  }

  const issues = [];
  const conflictSeatIds = new Set();

  const allocations = await SeatAllocation.find({ seatingPlan: plan._id })
    .populate('student', 'fullName rollNumber department academicYear semester isActive')
    .populate('department', 'name code')
    .populate('hall', 'hallName hallNumber rows columns isAvailable totalCapacity');

  const eligibleStudents = await Student.find({
    isActive: true,
    academicYear: plan.examination.academicYear,
    semester: plan.examination.semester,
    department: {
      $in: plan.examination.eligibleDepartments.map((d) => d._id || d),
    },
  }).select('_id rollNumber fullName');

  const eligibleSet = new Set(eligibleStudents.map((s) => String(s._id)));
  const totalCapacity = plan.halls.reduce((sum, h) => sum + (h.totalCapacity || h.rows * h.columns), 0);

  // 1. Capacity check
  let capacitySufficient = totalCapacity >= eligibleStudents.length && allocations.length <= totalCapacity;
  if (totalCapacity < eligibleStudents.length) {
    issues.push(
      `Hall capacity (${totalCapacity}) is less than eligible students (${eligibleStudents.length}).`
    );
  }

  // Check seat bounds & duplicates
  let noDuplicates = true;
  const seenStudents = new Set();
  const seenPositions = new Set();
  let eligibilityValid = true;

  // Group allocations by hall & coordinate for adjacency check
  const gridMap = new Map(); // hallId -> Map("r:c" -> allocation)

  for (const alloc of allocations) {
    const sid = String(alloc.student?._id || alloc.student);
    const hid = String(alloc.hall?._id || alloc.hall);
    const posKey = `${hid}:${alloc.row}:${alloc.column}`;

    if (seenStudents.has(sid)) {
      noDuplicates = false;
      issues.push(`Student ${alloc.student?.rollNumber || sid} is assigned to multiple seats.`);
      conflictSeatIds.add(String(alloc._id));
    }
    seenStudents.add(sid);

    if (seenPositions.has(posKey)) {
      noDuplicates = false;
      issues.push(`Seat ${alloc.seatNumber} in ${alloc.hall?.hallNumber} has duplicate assignments.`);
      conflictSeatIds.add(String(alloc._id));
    }
    seenPositions.add(posKey);

    if (!eligibleSet.has(sid)) {
      eligibilityValid = false;
      issues.push(
        `Student ${alloc.student?.rollNumber || sid} is not eligible for this examination.`
      );
      conflictSeatIds.add(String(alloc._id));
    }

    if (alloc.hall && (alloc.row > alloc.hall.rows || alloc.column > alloc.hall.columns)) {
      capacitySufficient = false;
      issues.push(
        `Seat ${alloc.seatNumber} exceeds hall ${alloc.hall.hallNumber} dimensions.`
      );
      conflictSeatIds.add(String(alloc._id));
    }

    if (!gridMap.has(hid)) gridMap.set(hid, new Map());
    gridMap.get(hid).set(`${alloc.row}:${alloc.column}`, alloc);
  }

  // 2. Department separation check (orthogonal neighbors: left, right, up, down)
  let departmentSeparationValid = true;
  const reportedPairs = new Set();

  for (const [hid, cellMap] of gridMap.entries()) {
    for (const [coord, alloc] of cellMap.entries()) {
      const [r, c] = coord.split(':').map(Number);
      const neighbors = [
        cellMap.get(`${r}:${c + 1}`),
        cellMap.get(`${r + 1}:${c}`),
        cellMap.get(`${r}:${c - 1}`),
        cellMap.get(`${r - 1}:${c}`),
      ].filter(Boolean);

      for (const nb of neighbors) {
        if (String(nb.department?._id || nb.department) === String(alloc.department?._id || alloc.department)) {
          departmentSeparationValid = false;
          conflictSeatIds.add(String(alloc._id));
          conflictSeatIds.add(String(nb._id));
          const pairKey = [String(alloc._id), String(nb._id)].sort().join('|');
          if (!reportedPairs.has(pairKey)) {
            reportedPairs.add(pairKey);
            issues.push(
              `Department conflict (${alloc.department?.code || 'DEPT'}) in ${alloc.hall?.hallNumber}: seats ${alloc.seatNumber} (${alloc.student?.rollNumber}) and ${nb.seatNumber} (${nb.student?.rollNumber}) are adjacent.`
            );
          }
        }
      }
    }
  }

  // 3. Unallocated check
  const unallocated = eligibleStudents.filter((s) => !seenStudents.has(String(s._id)));
  const allEligibleAssigned = unallocated.length === 0;
  if (!allEligibleAssigned) {
    issues.push(`${unallocated.length} eligible student(s) remain unallocated.`);
  }

  // 4. Timetable clash check
  const clashCheck = await detectExaminationClashes({
    examDate: plan.examination.examDate,
    startTime: plan.examination.startTime,
    endTime: plan.examination.endTime,
    semester: plan.examination.semester,
    academicYear: plan.examination.academicYear,
    eligibleDepartments: plan.examination.eligibleDepartments.map((d) => d._id || d),
    excludeExamId: plan.examination._id,
  });

  const timetableValid = !clashCheck.hasClash && plan.examination.status !== 'cancelled';
  if (clashCheck.hasClash) {
    issues.push('Examination has an unresolved timetable clash with another scheduled exam.');
  }
  if (plan.examination.status === 'cancelled') {
    issues.push('Examination is cancelled.');
  }

  const isValid =
    capacitySufficient &&
    departmentSeparationValid &&
    noDuplicates &&
    eligibilityValid &&
    timetableValid &&
    allEligibleAssigned;

  plan.totalEligibleStudents = eligibleStudents.length;
  plan.totalAllocated = allocations.length;
  plan.totalUnallocated = unallocated.length;
  plan.unallocatedStudents = unallocated.map((s) => s._id);
  plan.validationSummary = {
    isValid,
    capacitySufficient,
    departmentSeparationValid,
    noDuplicates,
    allEligibleAssigned,
    issues,
  };
  await plan.save();

  return {
    isValid,
    capacitySufficient,
    departmentSeparationValid,
    noDuplicates,
    eligibilityValid,
    timetableValid,
    allEligibleAssigned,
    issues,
    conflictSeatIds: Array.from(conflictSeatIds),
  };
}

/**
 * Swap two student seats OR move one student to an empty seat in the seating plan,
 * validating department separation rules before committing.
 */
async function swapSeatsInPlan({
  seatingPlanId,
  allocationIdA,
  allocationIdB,
  targetHallId,
  targetRow,
  targetColumn,
  allowConflictPreview = false,
}) {
  const plan = await SeatingPlan.findById(seatingPlanId);
  if (!plan || !plan.examination) {
    const err = new Error('Seating plan or linked examination not found');
    err.statusCode = 404;
    throw err;
  }

  if (['published', 'locked'].includes(plan.status)) {
    const err = new Error(`Cannot modify seats when seating plan is ${plan.status}.`);
    err.statusCode = 409;
    throw err;
  }

  const allocA = await SeatAllocation.findOne({ _id: allocationIdA, seatingPlan: plan._id })
    .populate('student', 'fullName rollNumber')
    .populate('department', 'name code')
    .populate('hall', 'hallName hallNumber rows columns');

  if (!allocA) {
    const err = new Error('Source seat allocation not found');
    err.statusCode = 404;
    throw err;
  }

  let allocB = null;
  let destHallId = targetHallId ? String(targetHallId) : null;
  let destRow = targetRow;
  let destCol = targetColumn;

  if (allocationIdB) {
    allocB = await SeatAllocation.findOne({ _id: allocationIdB, seatingPlan: plan._id })
      .populate('student', 'fullName rollNumber')
      .populate('department', 'name code')
      .populate('hall', 'hallName hallNumber rows columns');

    if (!allocB) {
      const err = new Error('Target seat allocation not found');
      err.statusCode = 404;
      throw err;
    }

    if (String(allocA._id) === String(allocB._id)) {
      const err = new Error('Cannot swap a seat with itself.');
      err.statusCode = 400;
      throw err;
    }

    destHallId = String(allocB.hall._id);
    destRow = allocB.row;
    destCol = allocB.column;
  } else {
    if (!destHallId || !destRow || !destCol) {
      const err = new Error('Specify either a target allocation or an empty seat (hall, row, column).');
      err.statusCode = 400;
      throw err;
    }
    const occupied = await SeatAllocation.findOne({
      seatingPlan: plan._id,
      hall: destHallId,
      row: destRow,
      column: destCol,
    });
    if (occupied) {
      // Treat as swap with that occupant
      allocB = await SeatAllocation.findById(occupied._id)
        .populate('student', 'fullName rollNumber')
        .populate('department', 'name code')
        .populate('hall', 'hallName hallNumber rows columns');
    }
  }

  const destHall = await ExaminationHall.findById(destHallId);
  if (!destHall || !plan.halls.some((h) => String(h) === String(destHall._id))) {
    const err = new Error('Target hall is not part of this seating plan.');
    err.statusCode = 400;
    throw err;
  }
  if (destRow < 1 || destRow > destHall.rows || destCol < 1 || destCol > destHall.columns) {
    const err = new Error('Target seat position is outside hall dimensions.');
    err.statusCode = 400;
    throw err;
  }

  // Load all allocations for the plan to simulate swap and check department separation
  const allAllocations = await SeatAllocation.find({ seatingPlan: plan._id })
    .populate('department', 'code name')
    .populate('student', 'rollNumber fullName');

  const simulatedGrid = new Map(); // "hallId:r:c" -> { allocId, deptId, deptCode, rollNumber }
  for (const a of allAllocations) {
    simulatedGrid.set(`${String(a.hall)}:${a.row}:${a.column}`, {
      allocId: String(a._id),
      deptId: String(a.department._id),
      deptCode: a.department.code,
      rollNumber: a.student.rollNumber,
    });
  }

  const posAKey = `${String(allocA.hall._id)}:${allocA.row}:${allocA.column}`;
  const posBKey = `${destHallId}:${destRow}:${destCol}`;

  const itemA = simulatedGrid.get(posAKey);
  const itemB = simulatedGrid.get(posBKey) || null;

  simulatedGrid.delete(posAKey);
  simulatedGrid.delete(posBKey);
  simulatedGrid.set(posBKey, itemA);
  if (itemB) {
    simulatedGrid.set(posAKey, itemB);
  }

  function findNeighborConflicts(hallId, r, c, item) {
    if (!item) return [];
    const dirs = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ];
    const conflicts = [];
    for (const [dr, dc] of dirs) {
      const nb = simulatedGrid.get(`${hallId}:${r + dr}:${c + dc}`);
      if (nb && nb.deptId === item.deptId) {
        conflicts.push(
          `${item.rollNumber} (${item.deptCode}) would be adjacent to ${nb.rollNumber} (${nb.deptCode}) at R${r + dr}-C${c + dc}`
        );
      }
    }
    return conflicts;
  }

  const swapConflicts = [
    ...findNeighborConflicts(destHallId, destRow, destCol, itemA),
    ...(itemB ? findNeighborConflicts(String(allocA.hall._id), allocA.row, allocA.column, itemB) : []),
  ];

  if (swapConflicts.length > 0 && !allowConflictPreview) {
    return {
      swapped: false,
      valid: false,
      conflicts: swapConflicts,
      message: `Seat swap rejected: ${swapConflicts[0]}`,
    };
  }

  // Persist swap atomically using a temporary negative row/col if swapping two occupied seats
  const origHallA = allocA.hall._id;
  const origRowA = allocA.row;
  const origColA = allocA.column;
  const origSeatA = allocA.seatNumber;

  if (allocB) {
    // Move B temporarily out of unique index collision
    await SeatAllocation.updateOne(
      { _id: allocB._id },
      { $set: { row: 9999, column: 9999, seatNumber: 'TEMP' } }
    );
    await SeatAllocation.updateOne(
      { _id: allocA._id },
      {
        $set: {
          hall: destHallId,
          row: destRow,
          column: destCol,
          seatNumber: formatSeatNumber(destRow, destCol),
        },
      }
    );
    await SeatAllocation.updateOne(
      { _id: allocB._id },
      {
        $set: {
          hall: origHallA,
          row: origRowA,
          column: origColA,
          seatNumber: origSeatA,
        },
      }
    );
  } else {
    await SeatAllocation.updateOne(
      { _id: allocA._id },
      {
        $set: {
          hall: destHallId,
          row: destRow,
          column: destCol,
          seatNumber: formatSeatNumber(destRow, destCol),
        },
      }
    );
  }

  if (plan.status === 'reviewed') {
    plan.status = 'generated';
    await plan.save();
  }

  const validation = await validateSeatingPlan(plan._id);

  return {
    swapped: true,
    valid: swapConflicts.length === 0,
    conflicts: swapConflicts,
    message: allocB
      ? `Swapped ${allocA.student.rollNumber} (${origSeatA}) with ${allocB.student.rollNumber} (${allocB.seatNumber}).`
      : `Moved ${allocA.student.rollNumber} from ${origSeatA} to ${formatSeatNumber(destRow, destCol)}.`,
    validation,
  };
}

module.exports = {
  formatSeatNumber,
  solveDepartmentSeparatedGrid,
  generateSeatingPlanForExam,
  validateSeatingPlan,
  swapSeatsInPlan,
};
