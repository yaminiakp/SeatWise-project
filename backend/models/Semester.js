const mongoose = require('mongoose');

const semesterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Semester name is required'],
      trim: true,
    },
    number: {
      type: Number,
      required: [true, 'Semester number is required'],
      min: 1,
      max: 12,
      unique: true,
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      default: null,
    },
    type: {
      type: String,
      enum: ['odd', 'even'],
      default: 'odd',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Semester', semesterSchema);
