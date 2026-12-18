const express = require('express');
const { protect, authorize } = require('../middleware/authMiddleware');
const ic = require('../controllers/infrastructureController');

const router = express.Router();

router.use(protect);

// Buildings
router.get('/buildings', authorize('super_admin', 'officer'), ic.getBuildings);
router.post('/buildings', authorize('super_admin'), ic.createBuilding);
router.put('/buildings/:id', authorize('super_admin'), ic.updateBuilding);
router.delete('/buildings/:id', authorize('super_admin'), ic.deleteBuilding);

// Floors
router.get('/floors', authorize('super_admin', 'officer'), ic.getFloors);
router.post('/floors', authorize('super_admin'), ic.createFloor);
router.put('/floors/:id', authorize('super_admin'), ic.updateFloor);
router.delete('/floors/:id', authorize('super_admin'), ic.deleteFloor);

// Examination Halls
router.get('/halls', authorize('super_admin', 'officer'), ic.getHalls);
router.post('/halls', authorize('super_admin'), ic.createHall);
router.put('/halls/:id', authorize('super_admin'), ic.updateHall);
router.delete('/halls/:id', authorize('super_admin'), ic.deleteHall);

module.exports = router;
