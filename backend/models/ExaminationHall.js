const mongoose = require('mongoose');

const examinationHallSchema = new mongoose.Schema(
  {
    hallName: {
      type: String,
      required: [true, 'Hall name is required'],
      trim: true,
    },
    hallNumber: {
      type: String,
      required: [true, 'Hall number is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Building',
      required: [true, 'Building is required'],
    },
    floor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Floor',
      required: [true, 'Floor is required'],
    },
    rows: {
      type: Number,
      required: [true, 'Number of rows is required'],
      min: 1,
      max: 50,
    },
    columns: {
      type: Number,
      required: [true, 'Number of columns is required'],
      min: 1,
      max: 50,
    },
    totalCapacity: {
      type: Number,
      min: 1,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

examinationHallSchema.pre('validate', function computeCapacity(next) {
  if (this.rows && this.columns) {
    this.totalCapacity = Number(this.rows) * Number(this.columns);
  }
  next();
});

examinationHallSchema.index({ building: 1, floor: 1 });

module.exports = mongoose.model('ExaminationHall', examinationHallSchema);
