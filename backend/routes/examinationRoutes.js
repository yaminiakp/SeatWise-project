const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ec = require('../controllers/examinationController');

const router = express.Router();

router.use(protect);
router.use(authorize('super_admin', 'officer'));

router.get('/', ec.getExaminations);
router.get('/:id', ec.getExaminationById);
router.post('/check-clashes', ec.checkClashes);
router.post('/', ec.createExamination);
router.put('/:id', ec.updateExamination);
router.delete('/:id', ec.deleteExamination);

module.exports = router;
