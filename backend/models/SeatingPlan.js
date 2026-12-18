const mongoose = require('mongoose');

const seatingPlanSchema = new mongoose.Schema(
  {
    examination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ['draft', 'generated', 'reviewed', 'published', 'locked'],
      default: 'draft',
    },
    halls: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ExaminationHall',
      },
    ],
    totalEligibleStudents: {
      type: Number,
      default: 0,
    },
    totalAllocated: {
      type: Number,
      default: 0,
    },
    totalUnallocated: {
      type: Number,
      default: 0,
    },
    unallocatedStudents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
      },
    ],
    validationSummary: {
      isValid: { type: Boolean, default: false },
      capacitySufficient: { type: Boolean, default: false },
      departmentSeparationValid: { type: Boolean, default: false },
      noDuplicates: { type: Boolean, default: true },
      allEligibleAssigned: { type: Boolean, default: false },
      issues: [{ type: String }],
    },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    generatedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt: { type: Date, default: null },
    lockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    lockedAt: { type: Date, default: null },
    unlockReason: { type: String, default: '' },
  },
  { timestamps: true }
);

seatingPlanSchema.index({ status: 1 });

module.exports = mongoose.model('SeatingPlan', seatingPlanSchema);
