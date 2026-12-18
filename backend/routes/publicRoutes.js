const express = require('express');
const rateLimit = require('express-rate-limit');
const pc = require('../controllers/publicController');

const router = express.Router();

const lookupLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many lookup requests. Please wait a few minutes and try again.',
  },
});

router.get('/stats', pc.getPublicStats);
router.get('/seat-lookup', lookupLimiter, pc.lookupSeatByRollNumber);

module.exports = router;
