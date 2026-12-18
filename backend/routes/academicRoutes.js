const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ac = require('../controllers/academicController');

const router = express.Router();

router.use(protect);

// Departments (Super Admin & Officer read; Super Admin write)
router.get('/departments', authorize('super_admin', 'officer'), ac.getDepartments);
router.post('/departments', authorize('super_admin'), ac.createDepartment);
router.put('/departments/:id', authorize('super_admin'), ac.updateDepartment);
router.delete('/departments/:id', authorize('super_admin'), ac.deleteDepartment);

// Branches
router.get('/branches', authorize('super_admin', 'officer'), ac.getBranches);
router.post('/branches', authorize('super_admin'), ac.createBranch);
router.put('/branches/:id', authorize('super_admin'), ac.updateBranch);
router.delete('/branches/:id', authorize('super_admin'), ac.deleteBranch);

// Academic Years
router.get('/academic-years', authorize('super_admin', 'officer'), ac.getAcademicYears);
router.post('/academic-years', authorize('super_admin'), ac.createAcademicYear);
router.put('/academic-years/:id', authorize('super_admin'), ac.updateAcademicYear);
router.delete('/academic-years/:id', authorize('super_admin'), ac.deleteAcademicYear);

// Semesters
router.get('/semesters', authorize('super_admin', 'officer'), ac.getSemesters);
router.post('/semesters', authorize('super_admin'), ac.createSemester);
router.put('/semesters/:id', authorize('super_admin'), ac.updateSemester);
router.delete('/semesters/:id', authorize('super_admin'), ac.deleteSemester);

// Subjects
router.get('/subjects', authorize('super_admin', 'officer'), ac.getSubjects);
router.post('/subjects', authorize('super_admin', 'officer'), ac.createSubject);
router.put('/subjects/:id', authorize('super_admin', 'officer'), ac.updateSubject);
router.delete('/subjects/:id', authorize('super_admin'), ac.deleteSubject);

// Officers (Super Admin only)
router.get('/officers', authorize('super_admin'), ac.getOfficers);
router.post('/officers', authorize('super_admin'), ac.createOfficer);
router.put('/officers/:id', authorize('super_admin'), ac.updateOfficer);
router.delete('/officers/:id', authorize('super_admin'), ac.deleteOfficer);

// Students (Super Admin full CRUD; Officer read/search)
router.get('/students', authorize('super_admin', 'officer'), ac.getStudents);
router.post('/students', authorize('super_admin'), ac.createStudent);
router.post('/students/import-csv', authorize('super_admin'), ac.importStudentsCsv);
router.put('/students/:id', authorize('super_admin'), ac.updateStudent);
router.delete('/students/:id', authorize('super_admin'), ac.deleteStudent);

module.exports = router;
