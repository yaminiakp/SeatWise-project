const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const sp = require('../controllers/studentPortalController');

const router = express.Router();

router.use(protect);
router.use(authorize('student'));

router.get('/dashboard', sp.getStudentPortalData);
router.get('/hall-ticket/:examId/pdf', sp.downloadMyHallTicket);

module.exports = router;
