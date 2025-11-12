const express = require('express');
const { body, validationResult } = require('express-validator');
const { getAuth, getFirestore } = require('../config/firebase');
const { verifyFirebaseToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const userService = require('../services/userService');

const router = express.Router();

/**
 * @route POST /api/auth/google
 * @desc Verify Firebase ID token from Google Sign-In and create/get user
 * @access Public
 */
router.post('/google', [
  body('idToken').notEmpty().withMessage('Firebase ID token is required'),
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
    const auth = getAuth();
    
    // Verify Firebase ID token directly (this handles Google tokens automatically)
    const decodedToken = await auth.verifyIdToken(idToken);
    const { uid, email, name, picture, email_verified } = decodedToken;

    // Get or create user record in Firebase Auth
    let userRecord;
    try {
      userRecord = await auth.getUser(uid);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        // This shouldn't happen since Firebase Auth creates the user during sign-in
        // But just in case, we'll get the user record again
        userRecord = await auth.getUser(uid);
      } else {
        throw error;
      }
    }

    // Handle user data in Firestore
    const userResult = await userService.handleUserSignIn(uid, {
      displayName: name,
      photoURL: picture,
      name: name,
      picture: picture
    });

    // Create custom token with role for consistency
    const customToken = await auth.createCustomToken(uid, {
      role: userResult.role,
      email_verified: email_verified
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
        firstTimeSetupComplete: userResult.user?.firstTimeSetupComplete || false,
        wasUpdated: userResult.wasUpdated || false
      }
    });

  } catch (error) {
    console.error('Firebase authentication error:', error);
    
    let message = 'Authentication failed';
    let status = 401;

    if (error.code === 'auth/id-token-expired') {
      message = 'Token has expired. Please sign in again.';
    } else if (error.code === 'auth/id-token-revoked') {
      message = 'Token has been revoked. Please sign in again.';
    } else if (error.code === 'auth/invalid-id-token') {
      message = 'Invalid token. Please try signing in again.';
    } else if (error.code === 'auth/user-not-found') {
      message = 'User not found. Please try signing in again.';
    }

    res.status(status).json({
      error: true,
      message,
      code: error.code,
      ...(process.env.NODE_ENV === 'development' && { details: error.message })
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
        // Merge Firebase Auth data with Firestore data
        ...firestoreUser,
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
 * @route PUT /api/auth/profile
 * @desc Update user profile data
 * @access Private
 */
router.put('/profile', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const { uid } = req.user;
    const updateData = req.body;

    // Validate required fields if this is a profile completion
    if (updateData.profileComplete) {
      const requiredFields = [
        'firstName', 'lastName', 'sex', 'birthDate', 'department', 'campus', 
        'employeeId', 'nationality', 'emergencyContactName', 'emergencyContactNumber'
      ];
      const missingFields = requiredFields.filter(field => !updateData[field]);
      
      if (missingFields.length > 0) {
        return res.status(400).json({
          error: true,
          message: 'Missing required fields for profile completion',
          missingFields
        });
      }
    }

    // Update user data in Firestore
    const updatedUser = await userService.updateUser(uid, updateData);
    
    // Get complete user data
    const userData = await userService.getUser(uid);

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: userData
      }
    });

  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to update profile'
    });
  }
}));

/**
 * @route GET /api/auth/user-data
 * @desc Get user's Firestore document data
 * @access Private
 */
router.get('/user-data', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const { uid } = req.user;
    
    // Get user data from Firestore
    const userData = await userService.getUser(uid);

    if (!userData) {
      return res.status(404).json({
        error: true,
        message: 'User profile not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        user: userData,
        exists: true
      }
    });

  } catch (error) {
    console.error('User data fetch error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to fetch user data'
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
router.get('/health', asyncHandler(async (req, res) => {
  const healthCheck = {
    service: 'Authentication Service',
    status: 'OK',
    timestamp: new Date().toISOString(),
    checks: {
      firebase: !!getAuth(),
      environment: {
        nodeEnv: process.env.NODE_ENV || 'development',
        hasFirebaseConfig: !!(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY),
        databaseId: process.env.FIRESTORE_DATABASE_ID || 'proffiledata'
      }
    }
  };

  // Test Firestore connection
  try {
    const testUser = await userService.getUser('test-connection');
    healthCheck.checks.firestore = 'Connected';
    healthCheck.checks.firestoreTest = 'Connection successful';
  } catch (error) {
    healthCheck.checks.firestore = 'Connection failed';
    healthCheck.checks.firestoreError = error.message;
    healthCheck.status = 'DEGRADED';
  }

  const statusCode = healthCheck.status === 'OK' ? 200 : 503;
  res.status(statusCode).json(healthCheck);
}));

/**
 * @route GET /api/auth/users
 * @desc Get all users from Firestore (Admin only)
 * @access Private (Super Admin)
 */
router.get('/users', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    // Check if the user has admin privileges
    // Note: In a production app, you'd want proper role-based access control
    const { uid } = req.user;
    const userData = await userService.getUser(uid);
    
    if (!userData || (userData.role !== 'admin' && userData.role !== 'sadmin')) {
      return res.status(403).json({
        error: true,
        message: 'Access denied. Admin privileges required.'
      });
    }

    // Get all users from Firestore
    const users = await userService.getAllUsers();

    res.status(200).json({
      success: true,
      data: {
        users: users,
        total: users.length
      }
    });

  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to fetch users data'
    });
  }
}));

/**
 * @route GET /api/auth/users/:userId
 * @desc Get detailed user information by ID (Admin only)
 * @access Private (Super Admin)
 */
router.get('/users/:userId', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    // Check if the user has admin privileges
    const { uid } = req.user;
    const userData = await userService.getUser(uid);
    
    if (!userData || (userData.role !== 'admin' && userData.role !== 'sadmin')) {
      return res.status(403).json({
        error: true,
        message: 'Access denied. Admin privileges required.'
      });
    }

    const { userId } = req.params;
    
    // Get detailed user data from Firestore
    const userDetails = await userService.getUser(userId);

    if (!userDetails) {
      return res.status(404).json({
        error: true,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        user: userDetails
      }
    });

  } catch (error) {
    console.error('Get user details error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to fetch user details'
    });
  }
}));

/**
 * @route PUT /api/auth/user-role
 * @desc Update user role (admin only)
 * @access Private (Admin)
 */
router.put('/user-role', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const { uid, role } = req.body;
    
    // Get current user's role from Firestore
    const currentUserData = await userService.getUser(req.user.uid);
    if (!currentUserData) {
      return res.status(403).json({
        error: true,
        message: 'User not found'
      });
    }
    
    const currentUserRole = currentUserData.role;

    // Check if current user is admin or super admin
    if (currentUserRole !== 'admin' && currentUserRole !== 'sadmin') {
      return res.status(403).json({
        error: true,
        message: 'Insufficient permissions to update user roles'
      });
    }

    // Validate role
    const validRoles = ['user', 'admin', 'sadmin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        error: true,
        message: 'Invalid role. Must be one of: user, admin, sadmin'
      });
    }

    // Update user role in Firestore
    await userService.updateUser(uid, { role });

    // Get updated user data
    const updatedUser = await userService.getUser(uid);

    res.status(200).json({
      success: true,
      message: 'User role updated successfully',
      data: {
        user: updatedUser
      }
    });

  } catch (error) {
    console.error('Role update error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to update user role'
    });
  }
}));

/**
 * @route PUT /api/auth/users/:userId/role
 * @desc Update user role by userId (Super Admin only)
 * @access Private (Super Admin)
 */
router.put('/users/:userId/role', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;
    
    // Get current user's role from Firestore
    const currentUserData = await userService.getUser(req.user.uid);
    if (!currentUserData) {
      return res.status(403).json({
        error: true,
        message: 'User not found'
      });
    }
    
    const currentUserRole = currentUserData.role;

    // Check if current user is super admin
    if (currentUserRole !== 'sadmin') {
      return res.status(403).json({
        error: true,
        message: 'Insufficient permissions. Super Admin privileges required.'
      });
    }

    // Validate role
    const validRoles = ['user', 'admin', 'sadmin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        error: true,
        message: 'Invalid role. Must be one of: user, admin, sadmin'
      });
    }

    // Update user role in Firestore
    await userService.updateUser(userId, { role });

    // Get updated user data
    const updatedUser = await userService.getUser(userId);

    res.status(200).json({
      success: true,
      message: 'User role updated successfully',
      data: {
        user: updatedUser
      }
    });

  } catch (error) {
    console.error('Role update error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to update user role'
    });
  }
}));

/**
 * @route PUT /api/auth/users/:userId/profile
 * @desc Update user profile by userId (Admin only)
 * @access Private (Admin)
 */
router.put('/users/:userId/profile', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const { userId } = req.params;
    const userData = req.body;
    
    // Get current user's role from Firestore
    const currentUserData = await userService.getUser(req.user.uid);
    if (!currentUserData) {
      return res.status(403).json({
        error: true,
        message: 'User not found'
      });
    }
    
    const currentUserRole = currentUserData.role;

    // Check if current user is admin or super admin
    if (currentUserRole !== 'admin' && currentUserRole !== 'sadmin') {
      return res.status(403).json({
        error: true,
        message: 'Access denied. Admin privileges required.'
      });
    }

    // Update user profile in Firestore
    await userService.updateUser(userId, userData);

    // Get updated user data
    const updatedUser = await userService.getUser(userId);

    res.status(200).json({
      success: true,
      message: 'User profile updated successfully',
      data: {
        user: updatedUser
      }
    });

  } catch (error) {
    console.error('User profile update error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to update user profile'
    });
  }
}));

/**
 * @route DELETE /api/auth/users/:userId
 * @desc Delete user (Super Admin only)
 * @access Private (Super Admin)
 */
router.delete('/users/:userId', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Get current user's role from Firestore
    const currentUserData = await userService.getUser(req.user.uid);
    if (!currentUserData) {
      return res.status(403).json({
        error: true,
        message: 'User not found'
      });
    }
    
    const currentUserRole = currentUserData.role;

    // Check if current user is super admin
    if (currentUserRole !== 'sadmin') {
      return res.status(403).json({
        error: true,
        message: 'Insufficient permissions. Super Admin privileges required.'
      });
    }

    // Prevent self-deletion
    if (userId === req.user.uid) {
      return res.status(400).json({
        error: true,
        message: 'Cannot delete your own account from admin panel'
      });
    }

    // Delete user from Firebase Auth
    const auth = getAuth();
    try {
      await auth.deleteUser(userId);
    } catch (authError) {
      console.warn('Firebase Auth user not found or already deleted:', authError);
    }

    // Delete user document from Firestore
    const db = getFirestore();
    await db.collection('users').doc(userId).delete();

    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });

  } catch (error) {
    console.error('User deletion error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to delete user'
    });
  }
}));

/**
 * @route GET /api/auth/users/search
 * @desc Search users for tagging (supports search by email, first name, middle name, last name, or full name)
 * @query q - Search query (optional)
 * @access Protected
 */
router.get('/users/search', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const currentUserId = req.user.uid;
    const searchQuery = req.query.q || '';
    
    // Get all users
    const allUsers = await userService.getAllUsers();
    
    // Filter out current user and optionally search by name/email
    let filteredUsers = allUsers.filter(user => user.uid !== currentUserId);
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filteredUsers = filteredUsers.filter(user => {
        // Search in Google display name
        const googleDisplayName = (user.GoogleDisplayName || '').toLowerCase();
        
        // Search in email
        const email = (user.email || '').toLowerCase();
        
        // Search in first name, middle name, last name
        const firstName = (user.firstName || '').toLowerCase();
        const middleName = (user.middleName || '').toLowerCase();
        const lastName = (user.lastName || '').toLowerCase();
        
        // Combine all name fields for full name search
        const fullName = `${firstName} ${middleName} ${lastName}`.trim().toLowerCase();
        
        // Return true if query matches any field
        return googleDisplayName.includes(query) || 
               email.includes(query) || 
               firstName.includes(query) || 
               middleName.includes(query) || 
               lastName.includes(query) ||
               fullName.includes(query);
      });
    }
    
    // Return only necessary user info for tagging
    const usersForTagging = filteredUsers.map(user => ({
      uid: user.uid,
      displayName: user.GoogleDisplayName || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Unknown User',
      photoURL: user.GoogleProfilePictureURL || null,
      email: user.email || null,
      firstName: user.firstName || null,
      middleName: user.middleName || null,
      lastName: user.lastName || null
    }));
    
    res.status(200).json({
      success: true,
      data: usersForTagging,
      count: usersForTagging.length
    });

  } catch (error) {
    console.error('User search error:', error);
    res.status(500).json({
      error: true,
      message: 'Failed to search users'
    });
  }
}));

/**
 * @route GET /api/auth/departments
 * @desc Get all departments (read-only for all authenticated users)
 * @access Private (all authenticated users)
 */
router.get('/departments', verifyFirebaseToken, asyncHandler(async (req, res) => {
  const { getFirestore } = require('../config/firebase');
  const loggingService = require('../services/loggingService');
  
  try {
    const db = getFirestore();
    const departmentsSnapshot = await db.collection('admin').doc('departments').get();
    
    const departments = departmentsSnapshot.exists ? Object.values(departmentsSnapshot.data()) : [];

    await loggingService.logApiCall('GET', '/auth/departments', req.user, 200, 0);

    res.json({
      success: true,
      data: departments
    });
  } catch (error) {
    console.error('Error getting departments:', error);
    
    await loggingService.logApiCall('GET', '/auth/departments', req.user, 500, 0, {
      error: error.message
    });

    res.status(500).json({
      success: false,
      message: 'Failed to get departments',
      error: error.message
    });
  }
}));

module.exports = router;