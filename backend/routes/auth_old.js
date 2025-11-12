const express = require('express');
const { body, validationResult } = require('express-validator');
const { getAuth } = require('../config/firebase');
const { verifyFirebaseToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const userService = require('../services/userService');

const router = express.Router();

/**
 * @route POST /api/auth/google
 * @desc Verify Google ID token and create/get user
 * @access Public
 */
router.post('/google', [
  body('idToken').notEmpty().withMessage('Google ID token is required'),
], asyncHandler(async (req, res) => {
  // Check validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: true,
      message: 'Validation failed',
      details: errors.array()
    });
  }

  const { idToken } = req.body;

  try {
    console.log('🔐 Google Authentication Request:', {
      timestamp: new Date().toISOString(),
      tokenLength: idToken ? idToken.length : 0,
      tokenPrefix: idToken ? idToken.substring(0, 50) + '...' : 'No token',
      verifierConfigured: !!googleTokenVerifier,
      fallbackClientConfigured: !!googleClient,
      googleClientId: process.env.GOOGLE_CLIENT_ID ? '✓ Set' : '✗ Missing',
      systemTime: new Date().toISOString()
    });

    if (!googleTokenVerifier && !googleClient) {
      console.error('❌ Google authentication not configured');
      throw new Error('Google OAuth client not configured');
    }

    console.log('🔍 Verifying Google ID token with improved error handling...');
    
    // Use the improved token verifier first, fallback to original client
    let payload;
    if (googleTokenVerifier) {
      payload = await googleTokenVerifier.verifyToken(idToken);
    } else {
      // Fallback to original method with timeout
      const verificationPromise = googleClient.verifyIdToken({
        idToken: idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
      });

      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Token verification timeout')), 15000);
      });

      const ticket = await Promise.race([verificationPromise, timeoutPromise]);
      payload = ticket.getPayload();
    }
    const { sub: googleId, email, name, picture, email_verified, aud, iss, exp, iat } = payload;

    console.log('✅ Google token verified successfully:', {
      googleId: googleId,
      email: email,
      name: name,
      emailVerified: email_verified,
      audience: aud,
      issuer: iss,
      expiresAt: new Date(exp * 1000).toISOString(),
      issuedAt: new Date(iat * 1000).toISOString(),
      currentTime: new Date().toISOString()
    });

    // Create custom token for Firebase
    const auth = getAuth();
    
    // Check if user exists, create if not
    let userRecord;
    try {
      userRecord = await auth.getUserByEmail(email);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        // Create new user
        userRecord = await auth.createUser({
          uid: googleId,
          email: email,
          displayName: name,
          photoURL: picture,
          emailVerified: email_verified,
          providerData: [{
            uid: googleId,
            email: email,
            displayName: name,
            photoURL: picture,
            providerId: 'google.com'
          }]
        });
        console.log('✅ New user created:', userRecord.uid);
      } else {
        throw error;
      }
    }

    console.log('👤 Firebase user record:', {
      uid: userRecord.uid,
      email: userRecord.email,
      displayName: userRecord.displayName,
      isNewUser: !userRecord.metadata.lastSignInTime
    });

    // Handle user data in Firestore
    console.log('💾 Handling user data in Firestore...');
    const userResult = await userService.handleUserSignIn(userRecord.uid, {
      displayName: name,
      photoURL: picture,
      name: name,
      picture: picture
    });

    console.log('🔑 Creating custom token with role:', userResult.role);
    // Create custom token with role
    const customToken = await auth.createCustomToken(userRecord.uid, {
      provider: 'google',
      google_id: googleId,
      email_verified: email_verified,
      role: userResult.role
    });

    res.status(200).json({
      success: true,
      message: 'Authentication successful',
      data: {
        customToken,
        user: {
          uid: userRecord.uid,
          email: userRecord.email,
          displayName: userRecord.displayName,
          photoURL: userRecord.photoURL,
          emailVerified: userRecord.emailVerified,
          createdAt: userRecord.metadata.creationTime,
          lastSignIn: userRecord.metadata.lastSignInTime,
          role: userResult.role
        },
        isNewUser: userResult.isNewUser,
        wasUpdated: userResult.wasUpdated || false
      }
    });

  } catch (error) {
    console.error('❌ Google authentication error:', {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString()
    });
    
    let message = 'Google authentication failed';
    let statusCode = 401;
    
    // Handle specific error cases
    if (error.message && error.message.includes('No pem found for envelope')) {
      message = 'Token verification failed due to certificate issue. This might be a temporary problem. Please try again.';
      console.error('🔧 Certificate issue detected. Possible causes:');
      console.error('   - System clock is out of sync');
      console.error('   - Network issues fetching Google certificates');
      console.error('   - Token issued too recently or expired');
      statusCode = 503; // Service temporarily unavailable
    } else if (error.message && error.message.includes('Token verification timeout')) {
      message = 'Token verification timed out. Please check your internet connection and try again.';
      statusCode = 503;
    } else if (error.message && error.message.includes('Token used too early')) {
      message = 'Token not yet valid. Please try again in a few seconds.';
    } else if (error.message && error.message.includes('Token used too late')) {
      message = 'Token has expired. Please sign in again.';
    } else if (error.message && error.message.includes('Invalid token audience')) {
      message = 'Invalid token configuration. Please check your Google OAuth setup.';
      statusCode = 400;
    }

    res.status(statusCode).json({
      error: true,
      message,
      ...(process.env.NODE_ENV === 'development' && { 
        details: error.message,
        errorType: error.constructor.name,
        timestamp: new Date().toISOString()
      })
    });
  }
}));

/**
 * @route POST /api/auth/verify
 * @desc Verify Firebase ID token
 * @access Private
 */
router.post('/verify', verifyFirebaseToken, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Token is valid',
    data: {
      user: req.user
    }
  });
});

/**
 * @route GET /api/auth/profile
 * @desc Get user profile
 * @access Private
 */
router.get('/profile', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const auth = getAuth();
    const userRecord = await auth.getUser(req.user.uid);
    
    // Get user data from Firestore
    const firestoreUser = await userService.getUser(req.user.uid);

    res.status(200).json({
      success: true,
      data: {
        user: {
          uid: userRecord.uid,
          email: userRecord.email,
          displayName: userRecord.displayName,
          photoURL: userRecord.photoURL,
          emailVerified: userRecord.emailVerified,
          disabled: userRecord.disabled,
          createdAt: userRecord.metadata.creationTime,
          lastSignIn: userRecord.metadata.lastSignInTime,
          providerData: userRecord.providerData,
          role: firestoreUser?.role || 'user'
        }
      }
    });

  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to fetch user profile'
    });
  }
}));

/**
 * @route POST /api/auth/revoke
 * @desc Revoke user's refresh tokens
 * @access Private
 */
router.post('/revoke', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const auth = getAuth();
    await auth.revokeRefreshTokens(req.user.uid);

    res.status(200).json({
      success: true,
      message: 'All refresh tokens revoked successfully'
    });

  } catch (error) {
    console.error('Token revocation error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to revoke tokens'
    });
  }
}));

/**
 * @route DELETE /api/auth/delete
 * @desc Delete user account
 * @access Private
 */
router.delete('/delete', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const auth = getAuth();
    await auth.deleteUser(req.user.uid);

    res.status(200).json({
      success: true,
      message: 'User account deleted successfully'
    });

  } catch (error) {
    console.error('Account deletion error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to delete user account'
    });
  }
}));

/**
 * @route GET /api/auth/health
 * @desc Check authentication service health
 * @access Public
 */
router.get('/health', (req, res) => {
  const healthCheck = {
    service: 'Authentication Service',
    status: 'OK',
    timestamp: new Date().toISOString(),
    systemTime: new Date().toISOString(),
    checks: {
      firebase: !!getAuth(),
      googleOAuth: !!googleClient,
      googleTokenVerifier: !!googleTokenVerifier,
      tokenVerifierConfig: googleTokenVerifier ? googleTokenVerifier.getConfigStatus() : null,
      environment: {
        nodeEnv: process.env.NODE_ENV || 'development',
        hasFirebaseConfig: !!(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY),
        hasGoogleConfig: !!process.env.GOOGLE_CLIENT_ID,
        hasGoogleSecret: !!process.env.GOOGLE_CLIENT_SECRET
      },
      debugging: {
        clockSkewCheck: {
          serverTime: new Date().toISOString(),
          unixTimestamp: Math.floor(Date.now() / 1000)
        }
      }
    }
  };

  res.status(200).json(healthCheck);
});

module.exports = router;