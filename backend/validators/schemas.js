const { z } = require('zod');

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const departmentSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(15),
  description: z.string().max(500).optional().default(''),
  isActive: z.boolean().optional(),
});

const branchSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(20),
  department: objectIdString,
  isActive: z.boolean().optional(),
});

const academicYearSchema = z
  .object({
    name: z.string().min(4).max(30),
    startYear: z.coerce.number().int().min(2000).max(2100),
    endYear: z.coerce.number().int().min(2000).max(2100),
    isCurrent: z.boolean().optional().default(false),
    isActive: z.boolean().optional().default(true),
  })
  .refine((d) => d.endYear >= d.startYear, {
    message: 'End year must be greater than or equal to start year',
    path: ['endYear'],
  });

const semesterSchema = z.object({
  name: z.string().min(2).max(60),
  number: z.coerce.number().int().min(1).max(12),
  academicYear: objectIdString.nullable().optional(),
  type: z.enum(['odd', 'even']).optional().default('odd'),
  isActive: z.boolean().optional().default(true),
});

const subjectSchema = z.object({
  name: z.string().min(2).max(150),
  code: z.string().min(2).max(20),
  department: objectIdString,
  branch: objectIdString.nullable().optional(),
  semester: objectIdString,
  credits: z.coerce.number().int().min(1).max(10).optional().default(4),
  description: z.string().max(500).optional().default(''),
});

const studentSchema = z.object({
  fullName: z.string().min(2).max(120),
  rollNumber: z.string().min(2).max(30),
  email: z.string().email(),
  department: objectIdString,
  branch: objectIdString.nullable().optional(),
  academicYear: objectIdString,
  year: z.coerce.number().int().min(1).max(6),
  semester: objectIdString,
  phoneNumber: z.string().max(20).optional().default(''),
  password: z.string().min(6).optional(),
  isActive: z.boolean().optional(),
});

const officerSchema = z.object({
  fullName: z.string().min(2).max(120),
  employeeId: z.string().min(2).max(30),
  email: z.string().email(),
  department: objectIdString.nullable().optional(),
  designation: z.string().max(100).optional().default('Examination Officer'),
  phoneNumber: z.string().max(20).optional().default(''),
  password: z.string().min(6).optional(),
  isActive: z.boolean().optional(),
});

const buildingSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(1).max(20),
  location: z.string().min(2).max(200),
  description: z.string().max(500).optional().default(''),
  isActive: z.boolean().optional(),
});

const floorSchema = z.object({
  floorNumber: z.coerce.number().int().min(-2).max(50),
  label: z.string().max(60).optional().default(''),
  building: objectIdString,
});

const hallSchema = z.object({
  hallName: z.string().min(2).max(120),
  hallNumber: z.string().min(1).max(30),
  building: objectIdString,
  floor: objectIdString,
  rows: z.coerce.number().int().min(1).max(50),
  columns: z.coerce.number().int().min(1).max(50),
  isAvailable: z.boolean().optional().default(true),
});

const examinationSchema = z
  .object({
    examName: z.string().min(3).max(150),
    academicYear: objectIdString,
    semester: objectIdString,
    subject: objectIdString,
    examDate: z.string().min(8),
    startTime: z.string().regex(timeRegex, 'Start time must be HH:mm'),
    endTime: z.string().regex(timeRegex, 'End time must be HH:mm'),
    eligibleDepartments: z.array(objectIdString).min(1, 'Select at least one department'),
    status: z.enum(['scheduled', 'ongoing', 'completed', 'cancelled']).optional(),
    instructions: z.string().max(1000).optional(),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  });

const generateSeatingSchema = z.object({
  hallIds: z.array(objectIdString).min(1, 'Select at least one examination hall'),
});

const swapSeatsSchema = z.object({
  allocationIdA: objectIdString,
  allocationIdB: objectIdString.optional(),
  targetHallId: objectIdString.optional(),
  targetRow: z.coerce.number().int().min(1).optional(),
  targetColumn: z.coerce.number().int().min(1).optional(),
});

module.exports = {
  loginSchema,
  departmentSchema,
  branchSchema,
  academicYearSchema,
  semesterSchema,
  subjectSchema,
  studentSchema,
  officerSchema,
  buildingSchema,
  floorSchema,
  hallSchema,
  examinationSchema,
  generateSeatingSchema,
  swapSeatsSchema,
};
