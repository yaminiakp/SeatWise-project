require('dotenv').config();
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Subject = require('../models/Subject');
const Officer = require('../models/Officer');
const Student = require('../models/Student');
const Building = require('../models/Building');
const Floor = require('../models/Floor');
const ExaminationHall = require('../models/ExaminationHall');
const Examination = require('../models/Examination');
const SeatingPlan = require('../models/SeatingPlan');
const SeatAllocation = require('../models/SeatAllocation');
const AuditLog = require('../models/AuditLog');
const { generateSeatingPlanForExam } = require('../services/seatAllocationService');

async function seedDatabase({ silent = false } = {}) {
  const log = (...args) => {
    if (!silent) console.log(...args);
  };

  // Clear existing collections
  await Promise.all([
    AuditLog.deleteMany({}),
    SeatAllocation.deleteMany({}),
    SeatingPlan.deleteMany({}),
    Examination.deleteMany({}),
    ExaminationHall.deleteMany({}),
    Floor.deleteMany({}),
    Building.deleteMany({}),
    Student.deleteMany({}),
    Officer.deleteMany({}),
    Subject.deleteMany({}),
    Semester.deleteMany({}),
    AcademicYear.deleteMany({}),
    Branch.deleteMany({}),
    Department.deleteMany({}),
    User.deleteMany({}),
  ]);

  log('Cleared existing database collections.');

  // 1. Users: 1 Super Admin, 2 Officers
  const superAdmin = await User.create({
    name: 'Dr. Arvind Menon',
    email: 'admin@seatwise.edu',
    password: 'Admin@123',
    role: 'super_admin',
  });

  const officerUser1 = await User.create({
    name: 'Prof. Kavitha Nair',
    email: 'officer1@seatwise.edu',
    password: 'Officer@123',
    role: 'officer',
  });

  const officerUser2 = await User.create({
    name: 'Prof. Rajesh Kulkarni',
    email: 'officer2@seatwise.edu',
    password: 'Officer@123',
    role: 'officer',
  });

  // 2. Departments
  const [cse, ece, eee, mech] = await Department.create([
    {
      name: 'Computer Science & Engineering',
      code: 'CSE',
      description: 'Software Systems, Algorithms, AI & Computing',
    },
    {
      name: 'Electronics & Communication Engineering',
      code: 'ECE',
      description: 'VLSI, Embedded Systems & Signal Processing',
    },
    {
      name: 'Electrical & Electronics Engineering',
      code: 'EEE',
      description: 'Power Systems, Machines & Control Engineering',
    },
    {
      name: 'Mechanical Engineering',
      code: 'MECH',
      description: 'Thermodynamics, Manufacturing & CAD',
    },
  ]);

  // 3. Branches
  const [cseCore, cseAi, eceVlsi, eeePower, mechAuto] = await Branch.create([
    { name: 'CSE Core', code: 'CSE-CORE', department: cse._id },
    { name: 'CSE AI & ML', code: 'CSE-AI', department: cse._id },
    { name: 'ECE VLSI & Embedded', code: 'ECE-VLSI', department: ece._id },
    { name: 'EEE Power Systems', code: 'EEE-PWR', department: eee._id },
    { name: 'Mechanical Design', code: 'MECH-DES', department: mech._id },
  ]);

  // 4. Officers
  await Officer.create([
    {
      user: officerUser1._id,
      fullName: 'Prof. Kavitha Nair',
      employeeId: 'OFF-101',
      email: 'officer1@seatwise.edu',
      department: cse._id,
      designation: 'Chief Examination Controller',
      phoneNumber: '+91-9845011223',
    },
    {
      user: officerUser2._id,
      fullName: 'Prof. Rajesh Kulkarni',
      employeeId: 'OFF-102',
      email: 'officer2@seatwise.edu',
      department: ece._id,
      designation: 'Assistant Examination Officer',
      phoneNumber: '+91-9845099887',
    },
  ]);

  // 5. Academic Years & Semesters
  const [acadYear26, acadYear25] = await AcademicYear.create([
    { name: '2026-2027', startYear: 2026, endYear: 2027, isCurrent: true },
    { name: '2025-2026', startYear: 2025, endYear: 2026, isCurrent: false },
  ]);

  const [sem1, sem3, sem5, sem7] = await Semester.create([
    { name: 'Semester 1', number: 1, academicYear: acadYear26._id, type: 'odd' },
    { name: 'Semester 3', number: 3, academicYear: acadYear26._id, type: 'odd' },
    { name: 'Semester 5', number: 5, academicYear: acadYear26._id, type: 'odd' },
    { name: 'Semester 7', number: 7, academicYear: acadYear26._id, type: 'odd' },
  ]);

  // 6. Subjects
  const [subDsa, subCn, subMath, subVlsi, subPower, subThermo] = await Subject.create([
    {
      name: 'Data Structures & Algorithms',
      code: 'CS501',
      department: cse._id,
      branch: cseCore._id,
      semester: sem5._id,
      credits: 4,
    },
    {
      name: 'Computer Networks',
      code: 'CS502',
      department: cse._id,
      branch: cseAi._id,
      semester: sem5._id,
      credits: 4,
    },
    {
      name: 'Applied Discrete Mathematics',
      code: 'MA501',
      department: cse._id,
      semester: sem5._id,
      credits: 4,
    },
    {
      name: 'Digital Signal Processing',
      code: 'EC501',
      department: ece._id,
      branch: eceVlsi._id,
      semester: sem5._id,
      credits: 4,
    },
    {
      name: 'Power Electronics',
      code: 'EE501',
      department: eee._id,
      branch: eeePower._id,
      semester: sem5._id,
      credits: 4,
    },
    {
      name: 'Heat & Mass Transfer',
      code: 'ME501',
      department: mech._id,
      branch: mechAuto._id,
      semester: sem5._id,
      credits: 4,
    },
  ]);

  // 7. 36 Students across 4 departments (10 CSE, 9 ECE, 9 EEE, 8 MECH)
  const studentSeed = [
    // CSE (10)
    { name: 'Aarav Sharma', roll: '24CSE001', email: 'student@seatwise.edu', dept: cse, branch: cseCore },
    { name: 'Ananya Iyer', roll: '24CSE002', email: 'ananya.iyer@seatwise.edu', dept: cse, branch: cseCore },
    { name: 'Rohan Verma', roll: '24CSE003', email: 'rohan.verma@seatwise.edu', dept: cse, branch: cseAi },
    { name: 'Priya Deshmukh', roll: '24CSE004', email: 'priya.deshmukh@seatwise.edu', dept: cse, branch: cseAi },
    { name: 'Karthik Reddy', roll: '24CSE005', email: 'karthik.reddy@seatwise.edu', dept: cse, branch: cseCore },
    { name: 'Sneha Patel', roll: '24CSE006', email: 'sneha.patel@seatwise.edu', dept: cse, branch: cseCore },
    { name: 'Vikram Joshi', roll: '24CSE007', email: 'vikram.joshi@seatwise.edu', dept: cse, branch: cseAi },
    { name: 'Meera Krishnan', roll: '24CSE008', email: 'meera.krishnan@seatwise.edu', dept: cse, branch: cseCore },
    { name: 'Aditya Malhotra', roll: '24CSE009', email: 'aditya.malhotra@seatwise.edu', dept: cse, branch: cseAi },
    { name: 'Divya Hegde', roll: '24CSE010', email: 'divya.hegde@seatwise.edu', dept: cse, branch: cseCore },
    // ECE (9)
    { name: 'Siddharth Rao', roll: '24ECE001', email: 'siddharth.rao@seatwise.edu', dept: ece, branch: eceVlsi },
    { name: 'Neha Kulkarni', roll: '24ECE002', email: 'neha.kulkarni@seatwise.edu', dept: ece, branch: eceVlsi },
    { name: 'Arjun Menon', roll: '24ECE003', email: 'arjun.menon@seatwise.edu', dept: ece, branch: eceVlsi },
    { name: 'Pooja Bhat', roll: '24ECE004', email: 'pooja.bhat@seatwise.edu', dept: ece, branch: eceVlsi },
    { name: 'Nikhil Gupta', roll: '24ECE005', email: 'nikhil.gupta@seatwise.edu', dept: ece, branch: eceVlsi },
    { name: 'Kavya Shetty', roll: '24ECE006', email: 'kavya.shetty@seatwise.edu', dept: ece, branch: eceVlsi },
    { name: 'Rahul Banerjee', roll: '24ECE007', email: 'rahul.banerjee@seatwise.edu', dept: ece, branch: eceVlsi },
    { name: 'Tanvi Saxena', roll: '24ECE008', email: 'tanvi.saxena@seatwise.edu', dept: ece, branch: eceVlsi },
    { name: 'Manish Tiwari', roll: '24ECE009', email: 'manish.tiwari@seatwise.edu', dept: ece, branch: eceVlsi },
    // EEE (9)
    { name: 'Varun Chawla', roll: '24EEE001', email: 'varun.chawla@seatwise.edu', dept: eee, branch: eeePower },
    { name: 'Ishita Ghosh', roll: '24EEE002', email: 'ishita.ghosh@seatwise.edu', dept: eee, branch: eeePower },
    { name: 'Pranav Das', roll: '24EEE003', email: 'pranav.das@seatwise.edu', dept: eee, branch: eeePower },
    { name: 'Shreya Kapoor', roll: '24EEE004', email: 'shreya.kapoor@seatwise.edu', dept: eee, branch: eeePower },
    { name: 'Deepak Yadav', roll: '24EEE005', email: 'deepak.yadav@seatwise.edu', dept: eee, branch: eeePower },
    { name: 'Nandini Bose', roll: '24EEE006', email: 'nandini.bose@seatwise.edu', dept: eee, branch: eeePower },
    { name: 'Saurabh Mishra', roll: '24EEE007', email: 'saurabh.mishra@seatwise.edu', dept: eee, branch: eeePower },
    { name: 'Ritika Jain', roll: '24EEE008', email: 'ritika.jain@seatwise.edu', dept: eee, branch: eeePower },
    { name: 'Harsh Vardhan', roll: '24EEE009', email: 'harsh.vardhan@seatwise.edu', dept: eee, branch: eeePower },
    // MECH (8)
    { name: 'Kunal Chauhan', roll: '24MECH001', email: 'kunal.chauhan@seatwise.edu', dept: mech, branch: mechAuto },
    { name: 'Riya Chatterjee', roll: '24MECH002', email: 'riya.chatterjee@seatwise.edu', dept: mech, branch: mechAuto },
    { name: 'Gaurav Saini', roll: '24MECH003', email: 'gaurav.saini@seatwise.edu', dept: mech, branch: mechAuto },
    { name: 'Aditi Kulkarni', roll: '24MECH004', email: 'aditi.kulkarni@seatwise.edu', dept: mech, branch: mechAuto },
    { name: 'Vivek Prasad', roll: '24MECH005', email: 'vivek.prasad@seatwise.edu', dept: mech, branch: mechAuto },
    { name: 'Simran Kaur', roll: '24MECH006', email: 'simran.kaur@seatwise.edu', dept: mech, branch: mechAuto },
    { name: 'Tarun Pillai', roll: '24MECH007', email: 'tarun.pillai@seatwise.edu', dept: mech, branch: mechAuto },
    { name: 'Bhavana Nair', roll: '24MECH008', email: 'bhavana.nair@seatwise.edu', dept: mech, branch: mechAuto },
  ];

  for (let i = 0; i < studentSeed.length; i += 1) {
    const s = studentSeed[i];
    const u = await User.create({
      name: s.name,
      email: s.email,
      password: 'Student@123',
      role: 'student',
    });
    await Student.create({
      user: u._id,
      fullName: s.name,
      rollNumber: s.roll,
      email: s.email,
      department: s.dept._id,
      branch: s.branch._id,
      academicYear: acadYear26._id,
      year: 3,
      semester: sem5._id,
      phoneNumber: `+91-98000${String(10000 + i).slice(0, 5)}`,
    });
  }

  // 8. Buildings, Floors, Halls
  const [mab, seb] = await Building.create([
    {
      name: 'Main Academic Block',
      code: 'MAB',
      location: 'Central Campus Quad',
      description: 'Primary examination & lecture complex',
    },
    {
      name: 'Science & Engineering Block',
      code: 'SEB',
      location: 'North Wing Avenue',
      description: 'Engineering laboratories and seminar halls',
    },
  ]);

  const [mabF0, mabF1, mabF2, sebF1, sebF2] = await Floor.create([
    { floorNumber: 0, label: 'Ground Floor', building: mab._id },
    { floorNumber: 1, label: 'First Floor', building: mab._id },
    { floorNumber: 2, label: 'Second Floor', building: mab._id },
    { floorNumber: 1, label: 'First Floor', building: seb._id },
    { floorNumber: 2, label: 'Second Floor', building: seb._id },
  ]);

  const [hall101, hall102, hall201, hallSeb101, hallSeb201] = await ExaminationHall.create([
    {
      hallName: 'Sir C.V. Raman Hall',
      hallNumber: 'MAB-101',
      building: mab._id,
      floor: mabF1._id,
      rows: 5,
      columns: 6,
      totalCapacity: 30,
      isAvailable: true,
    },
    {
      hallName: 'APJ Abdul Kalam Hall',
      hallNumber: 'MAB-102',
      building: mab._id,
      floor: mabF1._id,
      rows: 4,
      columns: 5,
      totalCapacity: 20,
      isAvailable: true,
    },
    {
      hallName: 'Visvesvaraya Auditorium',
      hallNumber: 'MAB-201',
      building: mab._id,
      floor: mabF2._id,
      rows: 5,
      columns: 6,
      totalCapacity: 30,
      isAvailable: true,
    },
    {
      hallName: 'Vikram Sarabhai Hall',
      hallNumber: 'SEB-101',
      building: seb._id,
      floor: sebF1._id,
      rows: 4,
      columns: 5,
      totalCapacity: 20,
      isAvailable: true,
    },
    {
      hallName: 'Homi Bhabha Seminar Room',
      hallNumber: 'SEB-201',
      building: seb._id,
      floor: sebF2._id,
      rows: 3,
      columns: 4,
      totalCapacity: 12,
      isAvailable: true,
    },
  ]);

  // 9. Sample Examinations (future dates relative to Dec 2026)
  const [exam1, exam2, exam3] = await Examination.create([
    {
      examName: 'End-Semester Examination — Data Structures & Algorithms',
      academicYear: acadYear26._id,
      semester: sem5._id,
      subject: subDsa._id,
      examDate: new Date('2026-12-21T00:00:00.000Z'),
      startTime: '09:30',
      endTime: '12:30',
      eligibleDepartments: [cse._id, ece._id, eee._id, mech._id],
      status: 'scheduled',
      createdBy: officerUser1._id,
    },
    {
      examName: 'End-Semester Examination — Computer Networks',
      academicYear: acadYear26._id,
      semester: sem5._id,
      subject: subCn._id,
      examDate: new Date('2026-12-23T00:00:00.000Z'),
      startTime: '09:30',
      endTime: '12:30',
      eligibleDepartments: [cse._id, ece._id],
      status: 'scheduled',
      createdBy: officerUser1._id,
    },
    {
      examName: 'End-Semester Examination — Applied Discrete Mathematics',
      academicYear: acadYear26._id,
      semester: sem5._id,
      subject: subMath._id,
      examDate: new Date('2026-12-26T00:00:00.000Z'),
      startTime: '14:00',
      endTime: '17:00',
      eligibleDepartments: [cse._id, ece._id, eee._id, mech._id],
      status: 'scheduled',
      createdBy: officerUser2._id,
    },
  ]);

  // 10. Generate & Publish/Lock Exam 1 seating plan
  const gen1 = await generateSeatingPlanForExam({
    examinationId: exam1._id,
    hallIds: [hall101._id, hall102._id],
    userId: officerUser1._id,
  });

  if (gen1.generated) {
    await SeatingPlan.findByIdAndUpdate(gen1.planId, {
      status: 'published',
      reviewedBy: officerUser1._id,
      reviewedAt: new Date(),
      publishedBy: officerUser1._id,
      publishedAt: new Date(),
    });
  }

  // 11. Generate Draft/Generated Seating Plan for Exam 2 (ready for visual planner demo!)
  await generateSeatingPlanForExam({
    examinationId: exam2._id,
    hallIds: [hall201._id],
    userId: officerUser2._id,
  });

  // 12. Audit Logs
  await AuditLog.create([
    {
      user: superAdmin._id,
      userName: superAdmin.name,
      role: superAdmin.role,
      action: 'SYSTEM_SEEDED',
      entityType: 'System',
      description: 'Initialized SeatWise academic records, 36 students, 5 halls, and 3 examinations.',
    },
    {
      user: officerUser1._id,
      userName: officerUser1.name,
      role: officerUser1.role,
      action: 'SEATING_PLAN_GENERATED',
      entityType: 'SeatingPlan',
      entityId: String(gen1.planId || ''),
      description: 'Generated department-separated seating plan for Data Structures & Algorithms (36/36 allocated).',
    },
    {
      user: officerUser1._id,
      userName: officerUser1.name,
      role: officerUser1.role,
      action: 'SEATING_PLAN_PUBLISHED',
      entityType: 'SeatingPlan',
      entityId: String(gen1.planId || ''),
      description: 'Published seating plan for Data Structures & Algorithms.',
    },
  ]);

  log('Seed completed successfully!');
  return {
    superAdminEmail: 'admin@seatwise.edu',
    officerEmail: 'officer1@seatwise.edu',
    studentEmail: 'student@seatwise.edu',
    sampleRollNumber: '24CSE001',
  };
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase({ silent: false }))
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
