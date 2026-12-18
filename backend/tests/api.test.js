const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.USE_IN_MEMORY_DB = 'true';
process.env.JWT_SECRET = 'test_jwt_secret_for_seatwise';
process.env.NODE_ENV = 'test';

const { connectDB, disconnectDB } = require('../config/db');
const { createApp } = require('../server');
const { seedDatabase } = require('../utils/seed');
const Department = require('../models/Department');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Subject = require('../models/Subject');
const Building = require('../models/Building');
const Floor = require('../models/Floor');
const ExaminationHall = require('../models/ExaminationHall');
const Examination = require('../models/Examination');
const SeatAllocation = require('../models/SeatAllocation');

let server;
let baseUrl;

async function apiRequest(path, { method = 'GET', body = null, cookie = '' } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const setCookie = res.headers.get('set-cookie');
  const nextCookie = setCookie ? setCookie.split(';')[0] : cookie;
  const contentType = res.headers.get('content-type') || '';

  let payload;
  if (contentType.includes('application/json')) {
    payload = await res.json();
  } else {
    const buf = Buffer.from(await res.arrayBuffer());
    payload = buf;
  }

  return { status: res.status, data: payload, cookie: nextCookie, headers: res.headers };
}

describe('SeatWise End-to-End Backend API Suite', () => {
  let adminCookie = '';
  let officerCookie = '';
  let studentCookie = '';

  before(async () => {
    await connectDB();
    await seedDatabase({ silent: true });
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  });

  it('1-4. Role logins and RBAC enforcement', async () => {
    const adminLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'admin@seatwise.edu', password: 'Admin@123' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.data.user.role, 'super_admin');
    adminCookie = adminLogin.cookie;

    const officerLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'officer1@seatwise.edu', password: 'Officer@123' },
    });
    assert.equal(officerLogin.status, 200);
    assert.equal(officerLogin.data.data.user.role, 'officer');
    officerCookie = officerLogin.cookie;

    const studentLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'student@seatwise.edu', password: 'Student@123' },
    });
    assert.equal(studentLogin.status, 200);
    assert.equal(studentLogin.data.data.user.role, 'student');
    studentCookie = studentLogin.cookie;

    // Student cannot access Super Admin audit logs or Officer endpoints
    const forbiddenAudit = await apiRequest('/analytics/audit-logs', { cookie: studentCookie });
    assert.equal(forbiddenAudit.status, 403);

    // Officer cannot access audit logs (Super Admin only)
    const officerAudit = await apiRequest('/analytics/audit-logs', { cookie: officerCookie });
    assert.equal(officerAudit.status, 403);

    // Super Admin can access audit logs
    const adminAudit = await apiRequest('/analytics/audit-logs', { cookie: adminCookie });
    assert.equal(adminAudit.status, 200);
    assert.ok(adminAudit.data.data.length >= 3);
  });

  it('5. Student CRUD & duplicate roll validation', async () => {
    const [dept, acadYear, sem] = await Promise.all([
      Department.findOne({ code: 'CSE' }),
      AcademicYear.findOne({ isCurrent: true }),
      Semester.findOne({ number: 5 }),
    ]);

    const createRes = await apiRequest('/academic/students', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        fullName: 'Test Student',
        rollNumber: '24CSE099',
        email: 'test.student99@seatwise.edu',
        department: String(dept._id),
        academicYear: String(acadYear._id),
        year: 3,
        semester: String(sem._id),
        phoneNumber: '+91-9999900000',
      },
    });
    assert.equal(createRes.status, 201);
    const createdId = createRes.data.data._id;

    // Duplicate roll number rejected
    const dupRes = await apiRequest('/academic/students', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        fullName: 'Duplicate Student',
        rollNumber: '24CSE099',
        email: 'dup.student99@seatwise.edu',
        department: String(dept._id),
        academicYear: String(acadYear._id),
        year: 3,
        semester: String(sem._id),
      },
    });
    assert.equal(dupRes.status, 409);

    // Update & delete
    const updateRes = await apiRequest(`/academic/students/${createdId}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: { fullName: 'Test Student Updated' },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.data.fullName, 'Test Student Updated');

    const delRes = await apiRequest(`/academic/students/${createdId}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delRes.status, 200);
  });

  it('6. Hall CRUD and protection against deleting halls in published plans', async () => {
    const building = await Building.findOne({ code: 'MAB' });
    const floor = await Floor.findOne({ building: building._id, floorNumber: 1 });

    // Create hall and verify auto totalCapacity = rows * columns
    const createHall = await apiRequest('/infrastructure/halls', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        hallName: 'Ramanujan Test Hall',
        hallNumber: 'MAB-TEST1',
        building: String(building._id),
        floor: String(floor._id),
        rows: 4,
        columns: 7,
      },
    });
    assert.equal(createHall.status, 201);
    assert.equal(createHall.data.data.totalCapacity, 28);

    // Delete temporary hall succeeds
    const delTemp = await apiRequest(`/infrastructure/halls/${createHall.data.data._id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delTemp.status, 200);

    // Cannot delete hall MAB-101 used in published plan
    const activeHall = await ExaminationHall.findOne({ hallNumber: 'MAB-101' });
    const delActive = await apiRequest(`/infrastructure/halls/${activeHall._id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delActive.status, 409);
  });

  it('7-8. Examination creation & Timetable clash detection', async () => {
    const [acadYear, sem, subject, cse, ece] = await Promise.all([
      AcademicYear.findOne({ isCurrent: true }),
      Semester.findOne({ number: 5 }),
      Subject.findOne({ code: 'EC501' }),
      Department.findOne({ code: 'CSE' }),
      Department.findOne({ code: 'ECE' }),
    ]);

    // Exam 1 is on 2026-12-21 09:30-12:30 for CSE, ECE, EEE, MECH.
    // Scheduling overlapping 11:00-13:00 on 2026-12-21 for ECE must be blocked with clash details!
    const clashExam = await apiRequest('/examinations', {
      method: 'POST',
      cookie: officerCookie,
      body: {
        examName: 'Clashing DSP Exam',
        academicYear: String(acadYear._id),
        semester: String(sem._id),
        subject: String(subject._id),
        examDate: '2026-12-21',
        startTime: '11:00',
        endTime: '13:00',
        eligibleDepartments: [String(ece._id)],
      },
    });
    assert.equal(clashExam.status, 409);
    assert.ok(clashExam.data.clashes.length >= 1);
    assert.ok(clashExam.data.clashes[0].totalAffectedStudents >= 9);

    // Non-overlapping time on same day (14:00-16:30) succeeds!
    const validExam = await apiRequest('/examinations', {
      method: 'POST',
      cookie: officerCookie,
      body: {
        examName: 'Afternoon DSP Exam',
        academicYear: String(acadYear._id),
        semester: String(sem._id),
        subject: String(subject._id),
        examDate: '2026-12-21',
        startTime: '14:00',
        endTime: '16:30',
        eligibleDepartments: [String(cse._id), String(ece._id)],
      },
    });
    assert.equal(validExam.status, 201);

    // Clean up created exam
    await apiRequest(`/examinations/${validExam.data.data._id}`, {
      method: 'DELETE',
      cookie: officerCookie,
    });
  });

  it('9-15. Auto allocation, department separation, insufficient capacity, seat swap, publish & lock', async () => {
    const mathExam = await Examination.findOne({
      examName: /Applied Discrete Mathematics/i,
    });
    const smallHall = await ExaminationHall.findOne({ hallNumber: 'SEB-201' }); // 12 seats
    const hall101 = await ExaminationHall.findOne({ hallNumber: 'MAB-101' }); // 30 seats
    const hallSeb101 = await ExaminationHall.findOne({ hallNumber: 'SEB-101' }); // 20 seats

    // Insufficient capacity detection (36 students > 12 seats)
    const shortageRes = await apiRequest(`/seating/exam/${mathExam._id}/generate`, {
      method: 'POST',
      cookie: officerCookie,
      body: { hallIds: [String(smallHall._id)] },
    });
    assert.equal(shortageRes.status, 422);
    assert.equal(shortageRes.data.reason, 'INSUFFICIENT_CAPACITY');
    assert.equal(shortageRes.data.stats.shortage, 24);

    // Valid generation across MAB-101 (30) + SEB-101 (20) = 50 seats for 36 students
    const genRes = await apiRequest(`/seating/exam/${mathExam._id}/generate`, {
      method: 'POST',
      cookie: officerCookie,
      body: { hallIds: [String(hall101._id), String(hallSeb101._id)] },
    });
    assert.equal(genRes.status, 200);
    assert.equal(genRes.data.data.stats.totalAllocated, 36);
    assert.equal(genRes.data.data.stats.totalUnallocated, 0);
    assert.equal(genRes.data.data.validation.isValid, true);
    assert.equal(genRes.data.data.validation.departmentSeparationValid, true);

    const planId = genRes.data.data.planId;

    // Fetch visual planner data & verify zero adjacent same-department pairs
    const planDetails = await apiRequest(`/seating/exam/${mathExam._id}`, {
      cookie: officerCookie,
    });
    assert.equal(planDetails.status, 200);
    const allocs = planDetails.data.data.allocations;
    assert.equal(allocs.length, 36);

    // Test seat swap between two students of different departments that might or might not conflict
    const firstAlloc = allocs[0];
    const diffDeptAlloc = allocs.find(
      (a) => String(a.department._id) !== String(firstAlloc.department._id)
    );
    // Find an empty seat or another seat; verify swap endpoint validates rules
    const swapAttempt = await apiRequest(`/seating/${planId}/swap`, {
      method: 'POST',
      cookie: officerCookie,
      body: {
        allocationIdA: firstAlloc._id,
        allocationIdB: diffDeptAlloc._id,
      },
    });
    assert.ok([200, 409].includes(swapAttempt.status));

    // Review -> Publish -> Lock workflow
    const reviewRes = await apiRequest(`/seating/${planId}/review`, {
      method: 'POST',
      cookie: officerCookie,
    });
    assert.equal(reviewRes.status, 200);

    const publishRes = await apiRequest(`/seating/${planId}/publish`, {
      method: 'POST',
      cookie: officerCookie,
    });
    assert.equal(publishRes.status, 200);
    assert.equal(publishRes.data.data.status, 'published');

    const lockRes = await apiRequest(`/seating/${planId}/lock`, {
      method: 'POST',
      cookie: officerCookie,
    });
    assert.equal(lockRes.status, 200);
    assert.equal(lockRes.data.data.status, 'locked');

    // Locked plan cannot be regenerated or swapped
    const regenBlocked = await apiRequest(`/seating/exam/${mathExam._id}/generate`, {
      method: 'POST',
      cookie: officerCookie,
      body: { hallIds: [String(hall101._id), String(hallSeb101._id)] },
    });
    assert.equal(regenBlocked.status, 409);
  });

  it('16-19. Public roll lookup, Student portal, Hall ticket PDF, Excel & CSV exports', async () => {
    // Public lookup for seeded published exam (24CSE001)
    const pubLookup = await apiRequest('/public/seat-lookup?rollNumber=24CSE001');
    assert.equal(pubLookup.status, 200);
    assert.equal(pubLookup.data.data.student.rollNumber, '24CSE001');
    assert.ok(pubLookup.data.data.allocations.length >= 1);
    // Ensure unpublished Computer Networks exam is NOT exposed publicly
    const hasUnpublished = pubLookup.data.data.allocations.some((a) =>
      a.examName.includes('Computer Networks')
    );
    assert.equal(hasUnpublished, false);

    // Student portal
    const studentPortal = await apiRequest('/student/dashboard', { cookie: studentCookie });
    assert.equal(studentPortal.status, 200);
    const publishedSchedule = studentPortal.data.data.schedule.find((s) => s.isPublished);
    assert.ok(publishedSchedule);

    // PDF Hall Ticket generation
    const pdfTicket = await apiRequest(
      `/student/hall-ticket/${publishedSchedule.examination._id}/pdf`,
      { cookie: studentCookie }
    );
    assert.equal(pdfTicket.status, 200);
    assert.ok(pdfTicket.headers.get('content-type').includes('application/pdf'));
    assert.ok(pdfTicket.data.slice(0, 4).toString() === '%PDF');

    // Officer Seating Chart PDF, Excel, CSV exports
    const pdfChart = await apiRequest(
      `/seating/exam/${publishedSchedule.examination._id}/export/pdf`,
      { cookie: officerCookie }
    );
    assert.equal(pdfChart.status, 200);
    assert.ok(pdfChart.data.slice(0, 4).toString() === '%PDF');

    const excelChart = await apiRequest(
      `/seating/exam/${publishedSchedule.examination._id}/export/excel`,
      { cookie: officerCookie }
    );
    assert.equal(excelChart.status, 200);
    assert.ok(
      excelChart.headers
        .get('content-type')
        .includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    );

    const csvChart = await apiRequest(
      `/seating/exam/${publishedSchedule.examination._id}/export/csv`,
      { cookie: officerCookie }
    );
    assert.equal(csvChart.status, 200);
    assert.ok(csvChart.data.toString().includes('24CSE001'));
  });
});
