const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Student = require('../models/Student');
const Officer = require('../models/Officer');
const { loginSchema } = require('../validators/schemas');
const { logAudit } = require('../utils/auditLogger');

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000,
  };
}

async function getProfileForUser(user) {
  if (user.role === 'student') {
    return Student.findOne({ user: user._id })
      .populate('department', 'name code')
      .populate('branch', 'name code')
      .populate('academicYear', 'name')
      .populate('semester', 'name number');
  }
  if (user.role === 'officer') {
    return Officer.findOne({ user: user._id }).populate('department', 'name code');
  }
  return null;
}

exports.login = async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const email = parsed.email.toLowerCase().trim();

    const user = await User.findOne({ email }).select('+password');
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await user.comparePassword(parsed.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = signToken(user);
    const profile = await getProfileForUser(user);

    await logAudit({
      user,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id,
      description: `${user.name} (${user.role}) logged in.`,
    });

    res.cookie('seatwise_token', token, getCookieOptions());
    res.json({
      success: true,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          lastLogin: user.lastLogin,
        },
        profile,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res) => {
  res.clearCookie('seatwise_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ success: true, message: 'Logged out successfully.' });
};

exports.getMe = async (req, res, next) => {
  try {
    const profile = await getProfileForUser(req.user);
    res.json({
      success: true,
      data: {
        user: {
          _id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          lastLogin: req.user.lastLogin,
        },
        profile,
      },
    });
  } catch (err) {
    next(err);
  }
};
