const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const { initializeFirebase } = require('./config/firebase');
const authRoutes = require('./routes/auth');
const documentRoutes = require('./routes/documents');
const announcementRoutes = require('./routes/announcements');
const templateRoutes = require('./routes/templates');
const adminRoutes = require('./routes/admin');
const journeyRoutes = require('./routes/journey');
const chatbotRoutes = require('./routes/chatbot');
const logsRoutes = require('./routes/logs');
const userCleanupRoutes = require('./routes/userCleanup');
const memoriesRoutes = require('./routes/memories');
const { errorHandler } = require('./middleware/errorHandler');
const loggingService = require('./services/loggingService');
const { logAPIRequest, logError } = require('./middleware/logger');
const { optionalFirebaseAuth } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust proxy - needed for accurate IP detection in rate limiter when behind a proxy (e.g., AWS Lambda, nginx, load balancer)
// This allows express to read X-Forwarded-For header for client IP
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration - supports both dev and production
// IMPORTANT: CORS must be applied BEFORE rate limiting so preflight OPTIONS requests are allowed
const isDevelopment = process.env.NODE_ENV === 'development';

const getAllowedOrigins = () => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  
  // In development, allow localhost variants for development flexibility
  if (isDevelopment) {
    return [
      'http://localhost:5173',
      'http://localhost:3000',
      'http://localhost:5000',
      'http://127.0.0.1:5173',
      frontendUrl
    ];
  }
  
  // In production, only allow the configured frontend URL
  return [frontendUrl];
};

app.use(cors({
  origin: getAllowedOrigins(),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 200 // For legacy browser support
}));

// Rate limiting - MUCH more lenient during development to allow React StrictMode double-invocations
// keyGenerator: custom function to extract client IP respecting proxy headers
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDevelopment ? 10000 : 500, // Development: 10000 req/15min (~11/sec), Production: 500 req/15min
  message: 'Too many requests from this IP, please try again later.',
  keyGenerator: (req, res) => {
    // In development, use a very permissive key to avoid rate-limiting during dev
    if (isDevelopment) {
      return 'dev-mode'; // All requests share same bucket in dev
    }
    // Use X-Forwarded-For header if available (behind proxy), otherwise use req.ip
    return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
  },
  skip: (req, res) => {
    // Skip rate limiting for OPTIONS (CORS preflight) requests
    return req.method === 'OPTIONS';
  }
});
app.use(limiter);

// Add security headers for Cross-Origin-Opener-Policy to support Firebase popup sign-in
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  next();
});

// Logging
app.use(morgan('combined'));

// API call logging middleware
app.use((req, res, next) => {
  const startTime = Date.now();
  
  // Override res.end to capture response time
  const originalEnd = res.end;
  res.end = function(chunk, encoding) {
    const responseTime = Date.now() - startTime;
    
    // Log the API call
    loggingService.logApiCall(
      req.method,
      req.originalUrl,
      req.user || null,
      res.statusCode,
      responseTime,
      {
        userAgent: req.get('User-Agent'),
        ip: req.ip || req.connection.remoteAddress
      }
    ).catch(err => {
      console.error('Failed to log API call:', err);
    });
    
    originalEnd.call(this, chunk, encoding);
  };
  
  next();
});

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Optional authentication middleware (populates req.user if token is present)
// This must run BEFORE the logger so user info is available
app.use(optionalFirebaseAuth);

// Enhanced logging middleware
app.use(logAPIRequest);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'ProfFile Backend'
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/journey', journeyRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/logs', logsRoutes);
app.use('/api/user-cleanup', userCleanupRoutes);
app.use('/api/memories', memoriesRoutes);

// Error logging middleware
app.use(logError);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    error: 'Not Found',
    message: 'The requested resource was not found on this server.'
  });
});

// Error handling middleware
app.use(errorHandler);

// Initialize Firebase before starting server
const startServer = async () => {
  try {
    // Initialize Firebase Admin SDK
    if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY) {
      await initializeFirebase();
    } else {
      console.warn('⚠️  Firebase credentials not found. Authentication will not work.');
      console.warn('   Please configure Firebase environment variables.');
    }

    // Start server - only if not running on Vercel
    if (require.main === module) {
      app.listen(PORT, () => {
        console.log(`🚀 Server is running on port ${PORT}`);
        console.log(`📊 Health check available at http://localhost:${PORT}/health`);
        console.log(`🔐 Auth endpoints available at http://localhost:${PORT}/api/auth`);
        console.log(`📢 Announcement endpoints available at http://localhost:${PORT}/api/announcements`);
        console.log(`📄 Document endpoints available at http://localhost:${PORT}/api/documents`);
        console.log(`📝 Template endpoints available at http://localhost:${PORT}/api/templates`);
        console.log(`⚙️  Admin endpoints available at http://localhost:${PORT}/api/admin`);
        console.log(`🚀 Journey endpoints available at http://localhost:${PORT}/api/journey`);
        console.log(`🤖 Chatbot endpoints available at http://localhost:${PORT}/api/chatbot`);
        console.log(`💻 Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`🌐 CORS Allowed Origins: ${getAllowedOrigins().join(', ')}`);
        console.log(`📍 Frontend URL from config: ${process.env.FRONTEND_URL || 'http://localhost:5173'}`);
      });
    }
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

module.exports = app;