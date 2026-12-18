const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

const INSTITUTION_NAME =
  process.env.INSTITUTION_NAME || 'SeatWise Institute of Engineering & Technology';

function formatDate(dateVal) {
  if (!dateVal) return 'N/A';
  return new Date(dateVal).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Stream a formal printable PDF Hall Ticket for a single student & examination.
 */
function streamHallTicketPdf(res, ticket) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const filename = `HallTicket_${ticket.student.rollNumber}_${ticket.examination.subject?.code || 'EXAM'}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  // Header Banner
  doc.rect(40, 40, 515, 76).fill('#0F2447');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text(INSTITUTION_NAME, 58, 54);
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor('#CBD5E1')
    .text('SeatWise – Smart Examination Seating & Hall Allocation System', 58, 78);
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor('#93C5FD')
    .text('OFFICIAL EXAMINATION HALL TICKET', 58, 95);

  // Badge on right
  doc.roundedRect(430, 55, 110, 44, 6).fill('#1E3A8A');
  doc.fillColor('#BFDBFE').font('Helvetica').fontSize(8).text('ALLOCATED SEAT', 435, 63, {
    width: 100,
    align: 'center',
  });
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(16).text(ticket.seatNumber, 435, 76, {
    width: 100,
    align: 'center',
  });

  // Candidate Information Card
  let y = 136;
  doc.roundedRect(40, y, 515, 130, 6).lineWidth(1).strokeColor('#CBD5E1').stroke();
  doc.rect(40, y, 515, 26).fill('#F1F5F9');
  doc.fillColor('#0F2447').font('Helvetica-Bold').fontSize(10.5).text('CANDIDATE DETAILS', 54, y + 8);

  const leftColX = 54;
  const rightColX = 310;
  y += 38;

  const drawField = (x, posY, label, value) => {
    doc.fillColor('#64748B').font('Helvetica').fontSize(8.5).text(label.toUpperCase(), x, posY);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10.5).text(value || '-', x, posY + 11, {
      width: 230,
    });
  };

  drawField(leftColX, y, 'Student Name', ticket.student.fullName);
  drawField(rightColX, y, 'Roll Number', ticket.student.rollNumber);
  drawField(leftColX, y + 40, 'Department', `${ticket.student.department?.name || ''} (${ticket.student.department?.code || ''})`);
  drawField(rightColX, y + 40, 'Academic Year / Semester', `${ticket.examination.academicYear?.name || ''} • ${ticket.examination.semester?.name || ''}`);

  // Examination & Venue Details Card
  y = 286;
  doc.roundedRect(40, y, 515, 195, 6).lineWidth(1).strokeColor('#CBD5E1').stroke();
  doc.rect(40, y, 515, 26).fill('#F1F5F9');
  doc.fillColor('#0F2447').font('Helvetica-Bold').fontSize(10.5).text('EXAMINATION & VENUE DETAILS', 54, y + 8);

  y += 38;
  drawField(leftColX, y, 'Examination', ticket.examination.examName);
  drawField(
    rightColX,
    y,
    'Subject',
    `${ticket.examination.subject?.code || ''} - ${ticket.examination.subject?.name || ''}`
  );
  drawField(leftColX, y + 42, 'Examination Date', formatDate(ticket.examination.examDate));
  drawField(
    rightColX,
    y + 42,
    'Time Slot',
    `${ticket.examination.startTime} - ${ticket.examination.endTime}`
  );
  drawField(
    leftColX,
    y + 84,
    'Building',
    `${ticket.hall.building?.name || ''} (${ticket.hall.building?.code || ''})`
  );
  drawField(
    rightColX,
    y + 84,
    'Floor',
    ticket.hall.floor?.label || `Floor ${ticket.hall.floor?.floorNumber ?? ''}`
  );
  drawField(
    leftColX,
    y + 122,
    'Examination Hall',
    `${ticket.hall.hallNumber} — ${ticket.hall.hallName}`
  );
  drawField(rightColX, y + 122, 'Seat Coordinates', `Row ${ticket.row}, Column ${ticket.column} (${ticket.seatNumber})`);

  // Instructions Box
  y = 502;
  doc.roundedRect(40, y, 515, 150, 6).lineWidth(1).strokeColor('#CBD5E1').stroke();
  doc.rect(40, y, 515, 26).fill('#F1F5F9');
  doc.fillColor('#0F2447').font('Helvetica-Bold').fontSize(10.5).text('EXAMINATION INSTRUCTIONS', 54, y + 8);

  const defaultInstructions = [
    '1. Candidates must report to the examination hall at least 20 minutes before the scheduled start time.',
    '2. Possession of a valid College Photo ID Card and this printed Hall Ticket is mandatory.',
    '3. Mobile phones, smartwatches, programmable calculators, and unauthorized materials are strictly prohibited.',
    '4. Occupy only the allocated seat number printed above. Unauthorized seat changes are treated as malpractice.',
    '5. Read all question paper instructions carefully before writing.',
  ];

  let instY = y + 36;
  doc.fillColor('#334155').font('Helvetica').fontSize(9.5);
  defaultInstructions.forEach((line) => {
    doc.text(line, 54, instY, { width: 488 });
    instY += 19;
  });

  if (ticket.examination.instructions) {
    doc
      .fillColor('#0F2447')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(`Note: ${ticket.examination.instructions}`, 54, instY + 2, { width: 488 });
  }

  // Signatures & Footer
  y = 690;
  doc.moveTo(54, y).lineTo(210, y).strokeColor('#94A3B8').stroke();
  doc.moveTo(385, y).lineTo(540, y).strokeColor('#94A3B8').stroke();
  doc.fillColor('#475569').font('Helvetica').fontSize(9).text('Candidate Signature', 54, y + 6, {
    width: 156,
    align: 'center',
  });
  doc.text('Controller of Examinations', 385, y + 6, {
    width: 155,
    align: 'center',
  });

  doc
    .fillColor('#94A3B8')
    .fontSize(8)
    .text(
      `Generated via SeatWise • Plan Status: ${String(ticket.planStatus || 'published').toUpperCase()} • Generated on ${new Date().toLocaleString()}`,
      40,
      760,
      { width: 515, align: 'center' }
    );

  doc.end();
}

/**
 * Stream a complete Examination Seating Chart PDF grouped by hall.
 */
function streamSeatingChartPdf(res, { plan, exam, allocations }) {
  const doc = new PDFDocument({ size: 'A4', margin: 36 });
  const filename = `SeatingChart_${exam.subject?.code || 'EXAM'}_${new Date(exam.examDate).toISOString().slice(0, 10)}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  // Group allocations by hall
  const hallGroups = new Map();
  for (const a of allocations) {
    const hId = String(a.hall._id);
    if (!hallGroups.has(hId)) {
      hallGroups.set(hId, { hall: a.hall, items: [] });
    }
    hallGroups.get(hId).items.push(a);
  }

  const groups = Array.from(hallGroups.values());
  if (groups.length === 0) {
    doc.font('Helvetica-Bold').fontSize(16).text('No seat allocations available for this examination.', 40, 60);
    doc.end();
    return;
  }

  groups.forEach((group, groupIdx) => {
    if (groupIdx > 0) doc.addPage();

    doc.rect(36, 36, 523, 62).fill('#0F2447');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(14).text(INSTITUTION_NAME, 50, 46);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#CBD5E1')
      .text(
        `${exam.examName} (${exam.subject?.code || ''} - ${exam.subject?.name || ''}) | ${formatDate(exam.examDate)} | ${exam.startTime} - ${exam.endTime}`,
        50,
        66
      );
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#93C5FD')
      .text(`Status: ${plan.status.toUpperCase()} | Total Allocated: ${plan.totalAllocated}/${plan.totalEligibleStudents}`, 50, 82);

    let y = 114;
    doc.roundedRect(36, y, 523, 42, 4).fill('#F1F5F9');
    doc
      .fillColor('#0F2447')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(
        `Hall: ${group.hall.hallNumber} — ${group.hall.hallName}`,
        48,
        y + 8
      );
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(9.5)
      .text(
        `Building: ${group.hall.building?.name || ''} | ${group.hall.floor?.label || ''} | Layout: ${group.hall.rows}x${group.hall.columns} | Occupants: ${group.items.length}/${group.hall.totalCapacity}`,
        48,
        y + 24
      );

    y += 54;
    // Table Header
    const drawTableHeader = (posY) => {
      doc.rect(36, posY, 523, 22).fill('#1E3A8A');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9);
      doc.text('Seat', 46, posY + 6, { width: 65 });
      doc.text('Roll Number', 115, posY + 6, { width: 110 });
      doc.text('Student Name', 230, posY + 6, { width: 185 });
      doc.text('Department', 420, posY + 6, { width: 125 });
      return posY + 24;
    };

    y = drawTableHeader(y);

    const sortedItems = [...group.items].sort((a, b) =>
      a.row !== b.row ? a.row - b.row : a.column - b.column
    );

    sortedItems.forEach((item, idx) => {
      if (y > 760) {
        doc.addPage();
        y = 40;
        y = drawTableHeader(y);
      }
      if (idx % 2 === 1) {
        doc.rect(36, y - 2, 523, 20).fill('#F8FAFC');
      }
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9).text(item.seatNumber, 46, y + 3, { width: 65 });
      doc.font('Helvetica').text(item.student?.rollNumber || '-', 115, y + 3, { width: 110 });
      doc.text(item.student?.fullName || '-', 230, y + 3, { width: 185 });
      doc.text(`${item.department?.code || ''} - ${item.department?.name || ''}`, 420, y + 3, {
        width: 130,
        ellipsis: true,
      });
      y += 20;
    });
  });

  doc.end();
}

/**
 * Stream an Excel (.xlsx) workbook for examination seating allocations.
 */
async function streamSeatingExcel(res, { plan, exam, allocations }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SeatWise';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Metric', key: 'metric', width: 30 },
    { header: 'Value', key: 'value', width: 45 },
  ];
  summarySheet.addRows([
    { metric: 'Institution', value: INSTITUTION_NAME },
    { metric: 'Examination Name', value: exam.examName },
    { metric: 'Subject', value: `${exam.subject?.code || ''} - ${exam.subject?.name || ''}` },
    { metric: 'Examination Date', value: formatDate(exam.examDate) },
    { metric: 'Time Slot', value: `${exam.startTime} - ${exam.endTime}` },
    { metric: 'Plan Status', value: plan.status.toUpperCase() },
    { metric: 'Total Eligible Students', value: plan.totalEligibleStudents },
    { metric: 'Total Allocated', value: plan.totalAllocated },
    { metric: 'Total Unallocated', value: plan.totalUnallocated },
  ]);
  summarySheet.getRow(1).font = { bold: true };

  const allocSheet = workbook.addWorksheet('Seat Allocations');
  allocSheet.columns = [
    { header: 'Hall Number', key: 'hallNumber', width: 14 },
    { header: 'Hall Name', key: 'hallName', width: 22 },
    { header: 'Building', key: 'building', width: 22 },
    { header: 'Floor', key: 'floor', width: 14 },
    { header: 'Seat Number', key: 'seatNumber', width: 14 },
    { header: 'Row', key: 'row', width: 8 },
    { header: 'Column', key: 'column', width: 8 },
    { header: 'Roll Number', key: 'rollNumber', width: 16 },
    { header: 'Student Name', key: 'studentName', width: 28 },
    { header: 'Department Code', key: 'deptCode', width: 16 },
    { header: 'Department Name', key: 'deptName', width: 30 },
  ];
  allocSheet.getRow(1).font = { bold: true };

  allocations.forEach((a) => {
    allocSheet.addRow({
      hallNumber: a.hall?.hallNumber || '',
      hallName: a.hall?.hallName || '',
      building: a.hall?.building?.name || '',
      floor: a.hall?.floor?.label || '',
      seatNumber: a.seatNumber,
      row: a.row,
      column: a.column,
      rollNumber: a.student?.rollNumber || '',
      studentName: a.student?.fullName || '',
      deptCode: a.department?.code || '',
      deptName: a.department?.name || '',
    });
  });

  const deptCounts = {};
  allocations.forEach((a) => {
    const code = a.department?.code || 'OTHER';
    deptCounts[code] = (deptCounts[code] || 0) + 1;
  });

  const deptSheet = workbook.addWorksheet('Department Distribution');
  deptSheet.columns = [
    { header: 'Department', key: 'department', width: 25 },
    { header: 'Allocated Students', key: 'count', width: 20 },
  ];
  deptSheet.getRow(1).font = { bold: true };
  Object.entries(deptCounts).forEach(([department, count]) => {
    deptSheet.addRow({ department, count });
  });

  const filename = `SeatWise_Report_${exam.subject?.code || 'EXAM'}.xlsx`;
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}

/**
 * Convert allocations into a downloadable CSV string.
 */
function buildSeatingCsv(allocations) {
  const escape = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    'Hall Number',
    'Hall Name',
    'Building',
    'Floor',
    'Seat Number',
    'Row',
    'Column',
    'Roll Number',
    'Student Name',
    'Department Code',
    'Department Name',
  ];

  const rows = allocations.map((a) =>
    [
      a.hall?.hallNumber,
      a.hall?.hallName,
      a.hall?.building?.name,
      a.hall?.floor?.label,
      a.seatNumber,
      a.row,
      a.column,
      a.student?.rollNumber,
      a.student?.fullName,
      a.department?.code,
      a.department?.name,
    ]
      .map(escape)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

module.exports = {
  streamHallTicketPdf,
  streamSeatingChartPdf,
  streamSeatingExcel,
  buildSeatingCsv,
};
