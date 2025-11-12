const express = require('express');
const router = express.Router();
const { getAuth, getFirestore } = require('../config/firebase');
const { verifyFirebaseToken } = require('../middleware/auth');

/**
 * @route POST /api/user-cleanup/by-email
 * @desc Clean up Firestore data for a deleted Firebase Auth user by email
 * @access Public (but should be called internally or by admin)
 */
router.post('/by-email', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required'
      });
    }

    console.log(`🧹 Starting cleanup for deleted user with email: ${email}`);

    const db = getFirestore();
    const auth = getAuth();

    // Check if user exists in Firebase Auth
    let userExists = false;
    let uid = null;

    try {
      const userRecord = await auth.getUserByEmail(email);
      userExists = true;
      uid = userRecord.uid;
      console.log(`⚠️ User still exists in Firebase Auth: ${uid}`);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        console.log(`✅ Confirmed: User not found in Firebase Auth`);
        userExists = false;
      } else {
        throw error;
      }
    }

    // If user still exists in Auth, don't clean up Firestore
    if (userExists) {
      return res.status(400).json({
        success: false,
        error: 'User still exists in Firebase Auth. Cannot clean up.',
        uid
      });
    }

    // Find user document in Firestore by email
    const usersSnapshot = await db.collection('users')
      .where('email', '==', email)
      .limit(1)
      .get();

    if (usersSnapshot.empty) {
      console.log(`ℹ️ No Firestore user document found for email: ${email}`);
      return res.status(404).json({
        success: false,
        error: 'No user document found in Firestore',
        message: 'User may have already been cleaned up'
      });
    }

    const userDoc = usersSnapshot.docs[0];
    uid = userDoc.id;
    const userData = userDoc.data();

    console.log(`📋 Found user document: ${uid}`);
    console.log(`👤 User data:`, { email: userData.email, name: userData.name, role: userData.role });

    // Start cleanup process
    const cleanupResults = {
      userDocument: false,
      documents: 0,
      journeys: 0,
      announcements: 0,
      systemLogs: 0
    };

    // 1. Delete user's documents
    const documentsSnapshot = await db.collection('documents')
      .where('owner.uid', '==', uid)
      .get();

    const documentBatch = db.batch();
    documentsSnapshot.forEach(doc => {
      documentBatch.delete(doc.ref);
      cleanupResults.documents++;
    });

    if (cleanupResults.documents > 0) {
      await documentBatch.commit();
      console.log(`🗑️ Deleted ${cleanupResults.documents} documents`);
    }

    // 2. Delete user's journeys
    const journeysSnapshot = await db.collection('journeys')
      .where('userId', '==', uid)
      .get();

    const journeyBatch = db.batch();
    journeysSnapshot.forEach(doc => {
      journeyBatch.delete(doc.ref);
      cleanupResults.journeys++;
    });

    if (cleanupResults.journeys > 0) {
      await journeyBatch.commit();
      console.log(`🗑️ Deleted ${cleanupResults.journeys} journeys`);
    }

    // 3. Delete user's announcements (if they created any)
    const announcementsSnapshot = await db.collection('announcements')
      .where('createdBy', '==', uid)
      .get();

    const announcementBatch = db.batch();
    announcementsSnapshot.forEach(doc => {
      announcementBatch.delete(doc.ref);
      cleanupResults.announcements++;
    });

    if (cleanupResults.announcements > 0) {
      await announcementBatch.commit();
      console.log(`🗑️ Deleted ${cleanupResults.announcements} announcements`);
    }

    // 4. Clean up system logs (optional - you may want to keep these for audit)
    // Uncomment if you want to delete logs too
    /*
    const logsSnapshot = await db.collection('systemLogs')
      .where('user.uid', '==', uid)
      .get();

    const logBatch = db.batch();
    logsSnapshot.forEach(doc => {
      logBatch.delete(doc.ref);
      cleanupResults.systemLogs++;
    });

    if (cleanupResults.systemLogs > 0) {
      await logBatch.commit();
      console.log(`🗑️ Deleted ${cleanupResults.systemLogs} system logs`);
    }
    */

    // 5. Finally, delete the user document
    await userDoc.ref.delete();
    cleanupResults.userDocument = true;
    console.log(`🗑️ Deleted user document: ${uid}`);

    console.log(`✅ Cleanup completed for user: ${email}`);

    res.status(200).json({
      success: true,
      message: 'User data cleaned up successfully',
      uid,
      email,
      cleanupResults
    });

  } catch (error) {
    console.error('❌ Error during user cleanup:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to clean up user data',
      details: error.message
    });
  }
});

/**
 * @route POST /api/user-cleanup/by-uid
 * @desc Clean up Firestore data for a deleted Firebase Auth user by UID
 * @access Admin only
 */
router.post('/by-uid', verifyFirebaseToken, async (req, res) => {
  try {
    const { uid } = req.body;

    if (!uid) {
      return res.status(400).json({
        success: false,
        error: 'UID is required'
      });
    }

    // Check if requester is admin
    if (req.user.role !== 'admin' && req.user.role !== 'sadmin') {
      return res.status(403).json({
        success: false,
        error: 'Unauthorized. Admin access required.'
      });
    }

    console.log(`🧹 Admin ${req.user.uid} starting cleanup for user: ${uid}`);

    const db = getFirestore();
    const auth = getAuth();

    // Check if user exists in Firebase Auth
    let userExists = false;
    try {
      await auth.getUser(uid);
      userExists = true;
      console.log(`⚠️ User still exists in Firebase Auth: ${uid}`);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        console.log(`✅ Confirmed: User not found in Firebase Auth`);
        userExists = false;
      } else {
        throw error;
      }
    }

    // Get user document
    const userDoc = await db.collection('users').doc(uid).get();

    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        error: 'User document not found in Firestore'
      });
    }

    const userData = userDoc.data();
    console.log(`📋 Found user document: ${uid}`);
    console.log(`👤 User data:`, { email: userData.email, name: userData.name, role: userData.role });

    // Start cleanup process
    const cleanupResults = {
      userDocument: false,
      documents: 0,
      journeys: 0,
      announcements: 0,
      authUser: false
    };

    // 1. Delete user's documents
    const documentsSnapshot = await db.collection('documents')
      .where('owner.uid', '==', uid)
      .get();

    const documentBatch = db.batch();
    documentsSnapshot.forEach(doc => {
      documentBatch.delete(doc.ref);
      cleanupResults.documents++;
    });

    if (cleanupResults.documents > 0) {
      await documentBatch.commit();
      console.log(`🗑️ Deleted ${cleanupResults.documents} documents`);
    }

    // 2. Delete user's journeys
    const journeysSnapshot = await db.collection('journeys')
      .where('userId', '==', uid)
      .get();

    const journeyBatch = db.batch();
    journeysSnapshot.forEach(doc => {
      journeyBatch.delete(doc.ref);
      cleanupResults.journeys++;
    });

    if (cleanupResults.journeys > 0) {
      await journeyBatch.commit();
      console.log(`🗑️ Deleted ${cleanupResults.journeys} journeys`);
    }

    // 3. Delete user's announcements
    const announcementsSnapshot = await db.collection('announcements')
      .where('createdBy', '==', uid)
      .get();

    const announcementBatch = db.batch();
    announcementsSnapshot.forEach(doc => {
      announcementBatch.delete(doc.ref);
      cleanupResults.announcements++;
    });

    if (cleanupResults.announcements > 0) {
      await announcementBatch.commit();
      console.log(`🗑️ Deleted ${cleanupResults.announcements} announcements`);
    }

    // 4. Delete from Firebase Auth if still exists
    if (userExists) {
      await auth.deleteUser(uid);
      cleanupResults.authUser = true;
      console.log(`🗑️ Deleted user from Firebase Auth: ${uid}`);
    }

    // 5. Finally, delete the user document
    await userDoc.ref.delete();
    cleanupResults.userDocument = true;
    console.log(`🗑️ Deleted user document: ${uid}`);

    console.log(`✅ Cleanup completed for user: ${uid}`);

    res.status(200).json({
      success: true,
      message: 'User data cleaned up successfully',
      uid,
      email: userData.email,
      cleanupResults
    });

  } catch (error) {
    console.error('❌ Error during user cleanup:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to clean up user data',
      details: error.message
    });
  }
});

module.exports = router;
