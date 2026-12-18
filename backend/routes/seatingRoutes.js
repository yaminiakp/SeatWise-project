const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const sc = require('../controllers/seatingController');

const router = express.Router();

router.use(protect);

router.get('/', authorize('super_admin', 'officer'), sc.getAllSeatingPlans);
router.get('/exam/:examId', authorize('super_admin', 'officer'), sc.getSeatingPlanByExam);

// Officer & Super Admin allocation / planner / publishing operations
router.post('/exam/:examId/generate', authorize('officer', 'super_admin'), sc.generateSeatingPlan);
router.post('/:planId/validate', authorize('officer', 'super_admin'), sc.validatePlan);
router.post('/:planId/swap', authorize('officer', 'super_admin'), sc.swapSeats);
router.post('/:planId/review', authorize('officer', 'super_admin'), sc.reviewSeatingPlan);
router.post('/:planId/publish', authorize('officer', 'super_admin'), sc.publishSeatingPlan);
router.post('/:planId/lock', authorize('officer', 'super_admin'), sc.lockSeatingPlan);

// Controlled unlock requires Super Admin + audit reason
router.post('/:planId/unlock', authorize('super_admin'), sc.unlockSeatingPlan);

// Reports & Exports
router.get('/exam/:examId/export/pdf', authorize('officer', 'super_admin'), sc.exportSeatingPdf);
router.get('/exam/:examId/export/excel', authorize('officer', 'super_admin'), sc.exportSeatingExcel);
router.get('/exam/:examId/export/csv', authorize('officer', 'super_admin'), sc.exportSeatingCsv);

module.exports = router;
