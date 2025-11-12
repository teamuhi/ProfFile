const errorHandler = (err, req, res, next) => {
  console.error('Error occurred:', err);

  // Default error response
  let error = {
    message: err.message || 'Internal Server Error',
    status: err.status || 500,
  };

  // Firebase Admin SDK errors
  if (err.code && err.code.startsWith('auth/')) {
    switch (err.code) {
      case 'auth/id-token-expired':
        error = {
          message: 'Authentication token has expired',
          status: 401,
        };
        break;
      case 'auth/id-token-revoked':
        error = {
          message: 'Authentication token has been revoked',
          status: 401,
        };
        break;
      case 'auth/invalid-id-token':
        error = {
          message: 'Invalid authentication token',
          status: 401,
        };
        break;
      case 'auth/user-not-found':
        error = {
          message: 'User not found',
          status: 404,
        };
        break;
      default:
        error = {
          message: 'Authentication failed',
          status: 401,
        };
    }
  }

  // Google OAuth errors
  if (err.message && err.message.includes('OAuth')) {
    error = {
      message: 'Google authentication failed',
      status: 401,
    };
  }

  // Validation errors
  if (err.name === 'ValidationError') {
    error = {
      message: 'Validation failed',
      status: 400,
      details: err.details || [],
    };
  }

  // Rate limiting errors
  if (err.status === 429) {
    error = {
      message: 'Too many requests, please try again later',
      status: 429,
    };
  }

  res.status(error.status).json({
    error: true,
    message: error.message,
    ...(error.details && { details: error.details }),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

module.exports = {
  errorHandler,
  asyncHandler,
};