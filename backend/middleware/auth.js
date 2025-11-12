const { getAuth } = require('../config/firebase');
const { asyncHandler } = require('./errorHandler');

/**
 * Middleware to verify Firebase ID token
 */
const verifyFirebaseToken = asyncHandler(async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: true,
        message: 'Authorization header missing or invalid format'
      });
    }

    const idToken = authHeader.split('Bearer ')[1];
    
    if (!idToken) {
      return res.status(401).json({
        error: true,
        message: 'ID token missing'
      });
    }

    // Verify the ID token
    const auth = getAuth();
    const decodedToken = await auth.verifyIdToken(idToken);
    
    // Add user information to request object
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name || decodedToken.email,
      picture: decodedToken.picture,
      emailVerified: decodedToken.email_verified,
      firebase: decodedToken
    };

    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    
    let message = 'Authentication failed';
    let status = 401;

    if (error.code === 'auth/id-token-expired') {
      message = 'Token has expired';
    } else if (error.code === 'auth/id-token-revoked') {
      message = 'Token has been revoked';
    } else if (error.code === 'auth/invalid-id-token') {
      message = 'Invalid token format';
    }

    return res.status(status).json({
      error: true,
      message,
      code: error.code
    });
  }
});

/**
 * Optional middleware to verify Firebase token (doesn't fail if no token provided)
 */
const optionalFirebaseAuth = asyncHandler(async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const idToken = authHeader.split('Bearer ')[1];
    
    if (!idToken) {
      return next();
    }

    const auth = getAuth();
    const decodedToken = await auth.verifyIdToken(idToken);
    
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name || decodedToken.email,
      picture: decodedToken.picture,
      emailVerified: decodedToken.email_verified,
      firebase: decodedToken
    };

    next();
  } catch (error) {
    // If token verification fails, continue without user info
    console.warn('Optional auth failed:', error.message);
    next();
  }
});

/**
 * Middleware to verify Firebase token from header or query parameter
 * Useful for iframe/object tag requests where headers can't be set
 */
const verifyFirebaseTokenFlexible = asyncHandler(async (req, res, next) => {
  try {
    let idToken = null;
    
    // Try to get token from Authorization header first
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      idToken = authHeader.split('Bearer ')[1];
    }
    
    // If not in header, try query parameter
    if (!idToken && req.query.token) {
      idToken = req.query.token;
    }
    
    if (!idToken) {
      return res.status(401).json({
        error: true,
        message: 'Authorization token missing'
      });
    }

    // Verify the ID token
    const auth = getAuth();
    const decodedToken = await auth.verifyIdToken(idToken);
    
    // Add user information to request object
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name || decodedToken.email,
      picture: decodedToken.picture,
      emailVerified: decodedToken.email_verified,
      firebase: decodedToken
    };

    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    
    let message = 'Authentication failed';
    let status = 401;

    if (error.code === 'auth/id-token-expired') {
      message = 'Token has expired';
    } else if (error.code === 'auth/id-token-revoked') {
      message = 'Token has been revoked';
    } else if (error.code === 'auth/invalid-id-token') {
      message = 'Invalid token format';
    }

    return res.status(status).json({
      error: true,
      message,
      code: error.code
    });
  }
});

/**
 * Middleware to require specific user roles
 */
const requireRole = (allowedRoles) => {
  return asyncHandler(async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: true,
          message: 'Authentication required'
        });
      }

      // Get user role from Firestore directly to avoid circular dependency
      const { getFirestore } = require('../config/firebase');
      const db = getFirestore();
      const userDoc = await db.collection('users').doc(req.user.uid).get();
      
      if (!userDoc.exists) {
        return res.status(403).json({
          error: true,
          message: 'User not found'
        });
      }

      const userData = userDoc.data();
      const userRole = userData.role || 'user';
      
      if (!allowedRoles.includes(userRole)) {
        return res.status(403).json({
          error: true,
          message: `Access denied. Required roles: ${allowedRoles.join(', ')}`
        });
      }

      // Add user role to request object for convenience
      req.user.role = userRole;
      
      next();
    } catch (error) {
      console.error('Role verification failed:', error);
      return res.status(500).json({
        error: true,
        message: 'Role verification failed'
      });
    }
  });
};

module.exports = {
  verifyFirebaseToken,
  verifyFirebaseTokenFlexible,
  optionalFirebaseAuth,
  requireRole,
  // Alias for compatibility
  authenticateToken: verifyFirebaseToken,
};