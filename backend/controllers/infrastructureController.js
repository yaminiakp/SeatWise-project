const Building = require('../models/Building');
const Floor = require('../models/Floor');
const ExaminationHall = require('../models/ExaminationHall');
const SeatingPlan = require('../models/SeatingPlan');
const { buildingSchema, floorSchema, hallSchema } = require('../validators/schemas');
const { logAudit } = require('../utils/auditLogger');

// ==================== BUILDINGS ====================
exports.getBuildings = async (req, res, next) => {
  try {
    const buildings = await Building.find().sort({ name: 1 });
    res.json({ success: true, data: buildings });
  } catch (err) {
    next(err);
  }
};

exports.createBuilding = async (req, res, next) => {
  try {
    const data = buildingSchema.parse(req.body);
    const building = await Building.create({
      ...data,
      code: data.code.toUpperCase().trim(),
    });
    await logAudit({
      user: req.user,
      action: 'BUILDING_CREATED',
      entityType: 'Building',
      entityId: building._id,
      description: `Created building ${building.name} (${building.code}).`,
    });
    res.status(201).json({ success: true, data: building });
  } catch (err) {
    next(err);
  }
};

exports.updateBuilding = async (req, res, next) => {
  try {
    const data = buildingSchema.partial().parse(req.body);
    if (data.code) data.code = data.code.toUpperCase().trim();
    const building = await Building.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    });
    if (!building) return res.status(404).json({ success: false, message: 'Building not found' });
    res.json({ success: true, data: building });
  } catch (err) {
    next(err);
  }
};

exports.deleteBuilding = async (req, res, next) => {
  try {
    const hallCount = await ExaminationHall.countDocuments({ building: req.params.id });
    if (hallCount > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete building containing examination halls.',
      });
    }
    const floorCount = await Floor.countDocuments({ building: req.params.id });
    if (floorCount > 0) {
      return res.status(409).json({
        success: false,
        message: 'Delete floors under this building first.',
      });
    }
    const building = await Building.findByIdAndDelete(req.params.id);
    if (!building) return res.status(404).json({ success: false, message: 'Building not found' });
    res.json({ success: true, message: 'Building deleted' });
  } catch (err) {
    next(err);
  }
};

// ==================== FLOORS ====================
exports.getFloors = async (req, res, next) => {
  try {
    const filter = req.query.building ? { building: req.query.building } : {};
    const floors = await Floor.find(filter)
      .populate('building', 'name code')
      .sort({ building: 1, floorNumber: 1 });
    res.json({ success: true, data: floors });
  } catch (err) {
    next(err);
  }
};

exports.createFloor = async (req, res, next) => {
  try {
    const data = floorSchema.parse(req.body);
    const floor = await Floor.create(data);
    const populated = await floor.populate('building', 'name code');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateFloor = async (req, res, next) => {
  try {
    const data = floorSchema.partial().parse(req.body);
    const floor = await Floor.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    }).populate('building', 'name code');
    if (!floor) return res.status(404).json({ success: false, message: 'Floor not found' });
    res.json({ success: true, data: floor });
  } catch (err) {
    next(err);
  }
};

exports.deleteFloor = async (req, res, next) => {
  try {
    const hallCount = await ExaminationHall.countDocuments({ floor: req.params.id });
    if (hallCount > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete floor containing examination halls.',
      });
    }
    const floor = await Floor.findByIdAndDelete(req.params.id);
    if (!floor) return res.status(404).json({ success: false, message: 'Floor not found' });
    res.json({ success: true, message: 'Floor deleted' });
  } catch (err) {
    next(err);
  }
};

// ==================== EXAMINATION HALLS ====================
exports.getHalls = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.building) filter.building = req.query.building;
    if (req.query.available === 'true') filter.isAvailable = true;
    if (req.query.search) {
      const rx = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ hallName: rx }, { hallNumber: rx }];
    }

    const halls = await ExaminationHall.find(filter)
      .populate('building', 'name code location')
      .populate('floor', 'floorNumber label')
      .sort({ hallNumber: 1 });
    res.json({ success: true, data: halls });
  } catch (err) {
    next(err);
  }
};

exports.createHall = async (req, res, next) => {
  try {
    const data = hallSchema.parse(req.body);
    const floor = await Floor.findById(data.floor);
    if (!floor || String(floor.building) !== String(data.building)) {
      return res.status(400).json({
        success: false,
        message: 'Selected floor does not belong to the selected building.',
      });
    }

    const hall = await ExaminationHall.create({
      ...data,
      hallNumber: data.hallNumber.toUpperCase().trim(),
      totalCapacity: data.rows * data.columns,
    });

    await logAudit({
      user: req.user,
      action: 'HALL_CREATED',
      entityType: 'ExaminationHall',
      entityId: hall._id,
      description: `Created hall ${hall.hallNumber} (${hall.hallName}) with capacity ${hall.totalCapacity}.`,
    });

    const populated = await ExaminationHall.findById(hall._id)
      .populate('building', 'name code location')
      .populate('floor', 'floorNumber label');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.updateHall = async (req, res, next) => {
  try {
    const data = hallSchema.partial().parse(req.body);
    const hall = await ExaminationHall.findById(req.params.id);
    if (!hall) return res.status(404).json({ success: false, message: 'Hall not found' });

    const activePlan = await SeatingPlan.findOne({
      halls: hall._id,
      status: { $in: ['published', 'locked'] },
    });
    if (activePlan && (data.rows !== undefined || data.columns !== undefined || data.isAvailable === false)) {
      return res.status(409).json({
        success: false,
        message: 'Cannot resize or disable a hall used in a published/locked seating plan.',
      });
    }

    if (data.hallName) hall.hallName = data.hallName;
    if (data.hallNumber) hall.hallNumber = data.hallNumber.toUpperCase().trim();
    if (data.building) hall.building = data.building;
    if (data.floor) hall.floor = data.floor;
    if (data.rows) hall.rows = data.rows;
    if (data.columns) hall.columns = data.columns;
    if (data.isAvailable !== undefined) hall.isAvailable = data.isAvailable;
    hall.totalCapacity = hall.rows * hall.columns;
    await hall.save();

    await logAudit({
      user: req.user,
      action: 'HALL_UPDATED',
      entityType: 'ExaminationHall',
      entityId: hall._id,
      description: `Updated hall ${hall.hallNumber} (${hall.rows}x${hall.columns} = ${hall.totalCapacity} seats).`,
    });

    const populated = await ExaminationHall.findById(hall._id)
      .populate('building', 'name code location')
      .populate('floor', 'floorNumber label');
    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

exports.deleteHall = async (req, res, next) => {
  try {
    const usedInPlan = await SeatingPlan.findOne({
      halls: req.params.id,
      status: { $in: ['generated', 'reviewed', 'published', 'locked'] },
    });
    if (usedInPlan) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete hall because it is assigned to an active or published seating plan.',
      });
    }

    const hall = await ExaminationHall.findByIdAndDelete(req.params.id);
    if (!hall) return res.status(404).json({ success: false, message: 'Hall not found' });

    await logAudit({
      user: req.user,
      action: 'HALL_DELETED',
      entityType: 'ExaminationHall',
      entityId: hall._id,
      description: `Deleted hall ${hall.hallNumber} (${hall.hallName}).`,
    });

    res.json({ success: true, message: 'Examination hall deleted' });
  } catch (err) {
    next(err);
  }
};
