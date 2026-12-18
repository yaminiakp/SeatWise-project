const { parse } = require('csv-parse/sync');
const Department = require('../models/Department');
const Branch = require('../models/Branch');
const AcademicYear = require('../models/AcademicYear');
const Semester = require('../models/Semester');
const Subject = require('../models/Subject');
const Student = require('../models/Student');
const Officer = require('../models/Officer');
const User = require('../models/User');
const SeatAllocation = require('../models/SeatAllocation');
const {
  departmentSchema,
  branchSchema,
  academicYearSchema,
  semesterSchema,
  subjectSchema,
  studentSchema,
  officerSchema,
} = require('../validators/schemas');
const { logAudit } = require('../utils/auditLogger');

// ==================== DEPARTMENTS ====================
exports.getDepartments = async (req, res, next) => {
  try {
    const departments = await Department.find().sort({ name: 1 });
    res.json({ success: true, data: departments });
  } catch (err) {
    next(err);
  }
};

exports.createDepartment = async (req, res, next) => {
  try {
    const data = departmentSchema.parse(req.body);
    const dept = await Department.create({
      ...data,
      code: data.code.toUpperCase().trim(),
    });
    await logAudit({
      user: req.user,
      action: 'DEPARTMENT_CREATED',
      entityType: 'Department',
      entityId: dept._id,
      description: `Created department ${dept.name} (${dept.code}).`,
    });
    res.status(201).json({ success: true, data: dept });
  } catch (err) {
    next(err);
  }
};

exports.updateDepartment = async (req, res, next) => {
  try {
    const data = departmentSchema.partial().parse(req.body);
    if (data.code) data.code = data.code.toUpperCase().trim();
    const dept = await Department.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    });
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found' });
    await logAudit({
      user: req.user,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'Department',
      entityId: dept._id,
      description: `Updated department ${dept.name} (${dept.code}).`,
    });
    res.json({ success: true, data: dept });
  } catch (err) {
    next(err);
  }
};

exports.deleteDepartment = async (req, res, next) => {
  try {
    const studentCount = await Student.countDocuments({ department: req.params.id });
    if (studentCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete department with ${studentCount} enrolled student(s).`,
      });
    }
    const dept = await Department.findByIdAndDelete(req.params.id);
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found' });
    await logAudit({
      user: req.user,
      action: 'DEPARTMENT_DELETED',
      entityType: 'Department',
      entityId: dept._id,
      description: `Deleted department ${dept.name} (${dept.code}).`,
    });
    res.json({ success: true, message: 'Department deleted' });
  } catch (err) {
    next(err);
  }
};

// ==================== BRANCHES ====================
exports.getBranches = async (req, res, next) => {
  try {
    const filter = req.query.department ? { department: req.query.department } : {};
    const branches = await Branch.find(filter)
      .populate('department', 'name code')
      .sort({ name: 1 });
    res.json({ success: true, data: branches });
  } catch (err) {
    next(err);
  }
};

exports.createBranch = async (req, res, next) => {
  try {
    const data = branchSchema.parse(req.body);
    const branch = await Branch.create({
      ...data,
      code: data.code.toUpperCase().trim(),
    });
    const populated = await branch.populate('department', 'name code');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateBranch = async (req, res, next) => {
  try {
    const data = branchSchema.partial().parse(req.body);
    if (data.code) data.code = data.code.toUpperCase().trim();
    const branch = await Branch.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    }).populate('department', 'name code');
    if (!branch) return res.status(404).json({ success: false, message: 'Branch not found' });
    res.json({ success: true, data: branch });
  } catch (err) {
    next(err);
  }
};

exports.deleteBranch = async (req, res, next) => {
  try {
    const branch = await Branch.findByIdAndDelete(req.params.id);
    if (!branch) return res.status(404).json({ success: false, message: 'Branch not found' });
    res.json({ success: true, message: 'Branch deleted' });
  } catch (err) {
    next(err);
  }
};

// ==================== ACADEMIC YEARS ====================
exports.getAcademicYears = async (req, res, next) => {
  try {
    const years = await AcademicYear.find().sort({ startYear: -1 });
    res.json({ success: true, data: years });
  } catch (err) {
    next(err);
  }
};

exports.createAcademicYear = async (req, res, next) => {
  try {
    const data = academicYearSchema.parse(req.body);
    if (data.isCurrent) {
      await AcademicYear.updateMany({}, { isCurrent: false });
    }
    const year = await AcademicYear.create(data);
    res.status(201).json({ success: true, data: year });
  } catch (err) {
    next(err);
  }
};

exports.updateAcademicYear = async (req, res, next) => {
  try {
    const data = academicYearSchema.parse(req.body);
    if (data.isCurrent) {
      await AcademicYear.updateMany({ _id: { $ne: req.params.id } }, { isCurrent: false });
    }
    const year = await AcademicYear.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    });
    if (!year) return res.status(404).json({ success: false, message: 'Academic year not found' });
    res.json({ success: true, data: year });
  } catch (err) {
    next(err);
  }
};

exports.deleteAcademicYear = async (req, res, next) => {
  try {
    const count = await Student.countDocuments({ academicYear: req.params.id });
    if (count > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete academic year referenced by students.',
      });
    }
    const year = await AcademicYear.findByIdAndDelete(req.params.id);
    if (!year) return res.status(404).json({ success: false, message: 'Academic year not found' });
    res.json({ success: true, message: 'Academic year deleted' });
  } catch (err) {
    next(err);
  }
};

// ==================== SEMESTERS ====================
exports.getSemesters = async (req, res, next) => {
  try {
    const semesters = await Semester.find()
      .populate('academicYear', 'name')
      .sort({ number: 1 });
    res.json({ success: true, data: semesters });
  } catch (err) {
    next(err);
  }
};

exports.createSemester = async (req, res, next) => {
  try {
    const data = semesterSchema.parse(req.body);
    const sem = await Semester.create(data);
    const populated = await sem.populate('academicYear', 'name');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateSemester = async (req, res, next) => {
  try {
    const data = semesterSchema.partial().parse(req.body);
    const sem = await Semester.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    }).populate('academicYear', 'name');
    if (!sem) return res.status(404).json({ success: false, message: 'Semester not found' });
    res.json({ success: true, data: sem });
  } catch (err) {
    next(err);
  }
};

exports.deleteSemester = async (req, res, next) => {
  try {
    const count = await Student.countDocuments({ semester: req.params.id });
    if (count > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete semester referenced by students.',
      });
    }
    const sem = await Semester.findByIdAndDelete(req.params.id);
    if (!sem) return res.status(404).json({ success: false, message: 'Semester not found' });
    res.json({ success: true, message: 'Semester deleted' });
  } catch (err) {
    next(err);
  }
};

// ==================== SUBJECTS ====================
exports.getSubjects = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.department) filter.department = req.query.department;
    if (req.query.semester) filter.semester = req.query.semester;
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: rx }, { code: rx }];
    }

    const subjects = await Subject.find(filter)
      .populate('department', 'name code')
      .populate('branch', 'name code')
      .populate('semester', 'name number')
      .sort({ code: 1 });
    res.json({ success: true, data: subjects });
  } catch (err) {
    next(err);
  }
};

exports.createSubject = async (req, res, next) => {
  try {
    const data = subjectSchema.parse(req.body);
    const subject = await Subject.create({
      ...data,
      code: data.code.toUpperCase().trim(),
      branch: data.branch || null,
    });
    const populated = await Subject.findById(subject._id)
      .populate('department', 'name code')
      .populate('branch', 'name code')
      .populate('semester', 'name number');
    await logAudit({
      user: req.user,
      action: 'SUBJECT_CREATED',
      entityType: 'Subject',
      entityId: subject._id,
      description: `Created subject ${subject.code} - ${subject.name}.`,
    });
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateSubject = async (req, res, next) => {
  try {
    const data = subjectSchema.partial().parse(req.body);
    if (data.code) data.code = data.code.toUpperCase().trim();
    const subject = await Subject.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    })
      .populate('department', 'name code')
      .populate('branch', 'name code')
      .populate('semester', 'name number');
    if (!subject) return res.status(404).json({ success: false, message: 'Subject not found' });
    res.json({ success: true, data: subject });
  } catch (err) {
    next(err);
  }
};

exports.deleteSubject = async (req, res, next) => {
  try {
    const subject = await Subject.findByIdAndDelete(req.params.id);
    if (!subject) return res.status(404).json({ success: false, message: 'Subject not found' });
    res.json({ success: true, message: 'Subject deleted' });
  } catch (err) {
    next(err);
  }
};

// ==================== OFFICERS ====================
exports.getOfficers = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ fullName: rx }, { employeeId: rx }, { email: rx }];
    }
    const officers = await Officer.find(filter)
      .populate('department', 'name code')
      .sort({ fullName: 1 });
    res.json({ success: true, data: officers });
  } catch (err) {
    next(err);
  }
};

exports.createOfficer = async (req, res, next) => {
  try {
    const data = officerSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'Email is already registered.' });
    }

    const user = await User.create({
      name: data.fullName,
      email,
      password: data.password || 'Officer@123',
      role: 'officer',
      isActive: data.isActive ?? true,
    });

    const officer = await Officer.create({
      user: user._id,
      fullName: data.fullName,
      employeeId: data.employeeId.toUpperCase().trim(),
      email,
      department: data.department || null,
      designation: data.designation || 'Examination Officer',
      phoneNumber: data.phoneNumber || '',
      isActive: data.isActive ?? true,
    });

    await logAudit({
      user: req.user,
      action: 'OFFICER_CREATED',
      entityType: 'Officer',
      entityId: officer._id,
      description: `Created officer ${officer.fullName} (${officer.employeeId}).`,
    });

    const populated = await officer.populate('department', 'name code');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateOfficer = async (req, res, next) => {
  try {
    const data = officerSchema.partial().parse(req.body);
    const officer = await Officer.findById(req.params.id);
    if (!officer) return res.status(404).json({ success: false, message: 'Officer not found' });

    if (data.fullName) officer.fullName = data.fullName;
    if (data.employeeId) officer.employeeId = data.employeeId.toUpperCase().trim();
    if (data.email) officer.email = data.email.toLowerCase().trim();
    if (data.department !== undefined) officer.department = data.department || null;
    if (data.designation !== undefined) officer.designation = data.designation;
    if (data.phoneNumber !== undefined) officer.phoneNumber = data.phoneNumber;
    if (data.isActive !== undefined) officer.isActive = data.isActive;
    await officer.save();

    const user = await User.findById(officer.user);
    if (user) {
      if (data.fullName) user.name = data.fullName;
      if (data.email) user.email = data.email.toLowerCase().trim();
      if (data.isActive !== undefined) user.isActive = data.isActive;
      if (data.password) user.password = data.password;
      await user.save();
    }

    await logAudit({
      user: req.user,
      action: 'OFFICER_UPDATED',
      entityType: 'Officer',
      entityId: officer._id,
      description: `Updated officer ${officer.fullName} (${officer.employeeId}).`,
    });

    const populated = await officer.populate('department', 'name code');
    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.deleteOfficer = async (req, res, next) => {
  try {
    const officer = await Officer.findById(req.params.id);
    if (!officer) return res.status(404).json({ success: false, message: 'Officer not found' });
    await User.findByIdAndDelete(officer.user);
    await Officer.findByIdAndDelete(officer._id);
    await logAudit({
      user: req.user,
      action: 'OFFICER_DELETED',
      entityType: 'Officer',
      entityId: officer._id,
      description: `Deleted officer ${officer.fullName} (${officer.employeeId}).`,
    });
    res.json({ success: true, message: 'Officer deleted' });
  } catch (err) {
    next(err);
  }
};

// ==================== STUDENTS ====================
exports.getStudents = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const filter = {};

    if (req.query.department) filter.department = req.query.department;
    if (req.query.semester) filter.semester = req.query.semester;
    if (req.query.academicYear) filter.academicYear = req.query.academicYear;
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ fullName: rx }, { rollNumber: rx }, { email: rx }];
    }

    const [students, total] = await Promise.all([
      Student.find(filter)
        .populate('department', 'name code')
        .populate('branch', 'name code')
        .populate('academicYear', 'name')
        .populate('semester', 'name number')
        .sort({ rollNumber: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Student.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: students,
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

exports.createStudent = async (req, res, next) => {
  try {
    const data = studentSchema.parse(req.body);
    const rollNumber = data.rollNumber.toUpperCase().trim();
    const email = data.email.toLowerCase().trim();

    const dupRoll = await Student.findOne({ rollNumber });
    if (dupRoll) {
      return res.status(409).json({
        success: false,
        message: `Roll number ${rollNumber} already exists.`,
      });
    }

    const dupUser = await User.findOne({ email });
    if (dupUser) {
      return res.status(409).json({
        success: false,
        message: `Email ${email} is already registered.`,
      });
    }

    const user = await User.create({
      name: data.fullName,
      email,
      password: data.password || 'Student@123',
      role: 'student',
      isActive: data.isActive ?? true,
    });

    const student = await Student.create({
      user: user._id,
      fullName: data.fullName,
      rollNumber,
      email,
      department: data.department,
      branch: data.branch || null,
      academicYear: data.academicYear,
      year: data.year,
      semester: data.semester,
      phoneNumber: data.phoneNumber || '',
      isActive: data.isActive ?? true,
    });

    await logAudit({
      user: req.user,
      action: 'STUDENT_CREATED',
      entityType: 'Student',
      entityId: student._id,
      description: `Added student ${student.fullName} (${student.rollNumber}).`,
    });

    const populated = await Student.findById(student._id)
      .populate('department', 'name code')
      .populate('branch', 'name code')
      .populate('academicYear', 'name')
      .populate('semester', 'name number');

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateStudent = async (req, res, next) => {
  try {
    const data = studentSchema.partial().parse(req.body);
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });

    if (data.rollNumber) {
      const normalizedRoll = data.rollNumber.toUpperCase().trim();
      const dup = await Student.findOne({
        rollNumber: normalizedRoll,
        _id: { $ne: student._id },
      });
      if (dup) {
        return res.status(409).json({
          success: false,
          message: `Roll number ${normalizedRoll} is already assigned to another student.`,
        });
      }
      student.rollNumber = normalizedRoll;
    }

    if (data.fullName) student.fullName = data.fullName;
    if (data.email) student.email = data.email.toLowerCase().trim();
    if (data.department) student.department = data.department;
    if (data.branch !== undefined) student.branch = data.branch || null;
    if (data.academicYear) student.academicYear = data.academicYear;
    if (data.year) student.year = data.year;
    if (data.semester) student.semester = data.semester;
    if (data.phoneNumber !== undefined) student.phoneNumber = data.phoneNumber;
    if (data.isActive !== undefined) student.isActive = data.isActive;
    await student.save();

    if (student.user) {
      const user = await User.findById(student.user);
      if (user) {
        if (data.fullName) user.name = data.fullName;
        if (data.email) user.email = data.email.toLowerCase().trim();
        if (data.isActive !== undefined) user.isActive = data.isActive;
        if (data.password) user.password = data.password;
        await user.save();
      }
    }

    await logAudit({
      user: req.user,
      action: 'STUDENT_UPDATED',
      entityType: 'Student',
      entityId: student._id,
      description: `Updated student ${student.fullName} (${student.rollNumber}).`,
    });

    const populated = await Student.findById(student._id)
      .populate('department', 'name code')
      .populate('branch', 'name code')
      .populate('academicYear', 'name')
      .populate('semester', 'name number');

    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.deleteStudent = async (req, res, next) => {
  try {
    const activeAlloc = await SeatAllocation.countDocuments({ student: req.params.id });
    if (activeAlloc > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete student who has seat allocation records. Deactivate instead.',
      });
    }
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });

    if (student.user) await User.findByIdAndDelete(student.user);
    await Student.findByIdAndDelete(student._id);

    await logAudit({
      user: req.user,
      action: 'STUDENT_DELETED',
      entityType: 'Student',
      entityId: student._id,
      description: `Deleted student ${student.fullName} (${student.rollNumber}).`,
    });

    res.json({ success: true, message: 'Student deleted' });
  } catch (err) {
    next(err);
  }
};

/**
 * Bulk import students from CSV payload: { csvText }
 * Expected CSV headers: fullName,rollNumber,email,departmentCode,branchCode,academicYear,year,semesterNumber,phoneNumber
 */
exports.importStudentsCsv = async (req, res, next) => {
  try {
    const { csvText } = req.body;
    if (!csvText || typeof csvText !== 'string') {
      return res.status(400).json({ success: false, message: 'CSV content is required.' });
    }

    const records = parse(csvText, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    if (records.length === 0) {
      return res.status(400).json({ success: false, message: 'CSV contains no rows.' });
    }

    const [departments, branches, years, semesters] = await Promise.all([
      Department.find(),
      Branch.find(),
      AcademicYear.find(),
      Semester.find(),
    ]);

    const deptByCode = new Map(departments.map((d) => [d.code.toUpperCase(), d]));
    const branchByCode = new Map(branches.map((b) => [b.code.toUpperCase(), b]));
    const yearByName = new Map(years.map((y) => [y.name, y]));
    const semByNum = new Map(semesters.map((s) => [String(s.number), s]));

    const inserted = [];
    const errors = [];

    for (let idx = 0; idx < records.length; idx += 1) {
      const row = records[idx];
      const lineNum = idx + 2;
      try {
        const rollNumber = (row.rollNumber || row.roll_number || '').toUpperCase().trim();
        const email = (row.email || '').toLowerCase().trim();
        const fullName = (row.fullName || row.full_name || row.name || '').trim();
        const deptCode = (row.departmentCode || row.department || '').toUpperCase().trim();
        const branchCode = (row.branchCode || row.branch || '').toUpperCase().trim();
        const yearName = (row.academicYear || row.academic_year || '').trim();
        const yearNum = Number(row.year || 1);
        const semNum = String(row.semesterNumber || row.semester || '').trim();
        const phoneNumber = (row.phoneNumber || row.phone || '').trim();

        if (!fullName || !rollNumber || !email) {
          errors.push(`Row ${lineNum}: Missing fullName, rollNumber, or email.`);
          continue;
        }
        const dept = deptByCode.get(deptCode);
        if (!dept) {
          errors.push(`Row ${lineNum}: Unknown departmentCode "${deptCode}".`);
          continue;
        }
        const acadYear = yearByName.get(yearName) || years.find((y) => y.isCurrent);
        if (!acadYear) {
          errors.push(`Row ${lineNum}: Unknown academicYear "${yearName}".`);
          continue;
        }
        const sem = semByNum.get(semNum);
        if (!sem) {
          errors.push(`Row ${lineNum}: Unknown semesterNumber "${semNum}".`);
          continue;
        }

        const existingRoll = await Student.findOne({ rollNumber });
        const existingEmail = await User.findOne({ email });
        if (existingRoll || existingEmail) {
          errors.push(`Row ${lineNum}: Duplicate rollNumber (${rollNumber}) or email (${email}).`);
          continue;
        }

        const branch = branchCode ? branchByCode.get(branchCode) : null;
        const user = await User.create({
          name: fullName,
          email,
          password: 'Student@123',
          role: 'student',
        });

        const student = await Student.create({
          user: user._id,
          fullName,
          rollNumber,
          email,
          department: dept._id,
          branch: branch ? branch._id : null,
          academicYear: acadYear._id,
          year: yearNum,
          semester: sem._id,
          phoneNumber,
        });
        inserted.push(student.rollNumber);
      } catch (rowErr) {
        errors.push(`Row ${lineNum}: ${rowErr.message}`);
      }
    }

    await logAudit({
      user: req.user,
      action: 'STUDENTS_CSV_IMPORTED',
      entityType: 'Student',
      description: `Imported ${inserted.length} student(s) via CSV (${errors.length} skipped).`,
      metadata: { insertedCount: inserted.length, errorCount: errors.length },
    });

    res.status(200).json({
      success: true,
      data: {
        importedCount: inserted.length,
        skippedCount: errors.length,
        importedRollNumbers: inserted,
        errors,
      },
    });
  } catch (err) {
    next(err);
  }
};
