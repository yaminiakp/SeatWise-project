const mongoose = require('mongoose');

const seatAllocationSchema = new mongoose.Schema(
  {
    seatingPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SeatingPlan',
      required: true,
    },
    examination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      required: true,
    },
    hall: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExaminationHall',
      required: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    row: {
      type: Number,
      required: true,
      min: 1,
    },
    column: {
      type: Number,
      required: true,
      min: 1,
    },
    seatNumber: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

seatAllocationSchema.index({ seatingPlan: 1, hall: 1, row: 1, column: 1 }, { unique: true });
seatAllocationSchema.index({ seatingPlan: 1, student: 1 }, { unique: true });
seatAllocationSchema.index({ examination: 1, student: 1 }, { unique: true });
seatAllocationSchema.index({ hall: 1, examination: 1 });

module.exports = mongoose.model('SeatAllocation', seatAllocationSchema);
