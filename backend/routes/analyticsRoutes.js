const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ac = require('../controllers/analyticsController');

const router = express.Router();

router.use(protect);

router.get('/dashboard', authorize('super_admin', 'officer'), ac.getDashboardAnalytics);
router.get('/reports', authorize('super_admin', 'officer'), ac.getReportsOverview);
router.get('/audit-logs', authorize('super_admin'), ac.getAuditLogs);

module.exports = router;
