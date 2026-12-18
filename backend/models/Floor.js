const mongoose = require('mongoose');

const floorSchema = new mongoose.Schema(
  {
    floorNumber: {
      type: Number,
      required: [true, 'Floor number is required'],
      min: -2,
      max: 50,
    },
    label: {
      type: String,
      trim: true,
      default: '',
    },
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Building',
      required: [true, 'Building reference is required'],
    },
  },
  { timestamps: true }
);

floorSchema.index({ building: 1, floorNumber: 1 }, { unique: true });

floorSchema.pre('save', function setLabel(next) {
  if (!this.label) {
    this.label = this.floorNumber === 0 ? 'Ground Floor' : `Floor ${this.floorNumber}`;
  }
  next();
});

module.exports = mongoose.model('Floor', floorSchema);
