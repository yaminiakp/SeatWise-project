require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const { connectDB, isUsingMemoryFallback } = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const academicRoutes = require('./routes/academicRoutes');
const infrastructureRoutes = require('./routes/infrastructureRoutes');
const examinationRoutes = require('./routes/examinationRoutes');
const seatingRoutes = require('./routes/seatingRoutes');
const studentPortalRoutes = require('./routes/studentPortalRoutes');
const publicRoutes = require('./routes/publicRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => {
    res.json({ success: true, service: 'SeatWise API', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/academic', academicRoutes);
  app.use('/api/infrastructure', infrastructureRoutes);
  app.use('/api/examinations', examinationRoutes);
  app.use('/api/seating', seatingRoutes);
  app.use('/api/student', studentPortalRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/analytics', analyticsRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(async () => {
      if (isUsingMemoryFallback()) {
        const { seedDatabase } = require('./utils/seed');
        await seedDatabase({ silent: false });
      }
      const app = createApp();
      app.listen(PORT, () => {
        console.log(`SeatWise backend running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err.message);
      process.exit(1);
    });
}

module.exports = { createApp };
