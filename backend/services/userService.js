const { getFirestore } = require('../config/firebase');

class UserService {
  constructor() {
    this.db = null;
    this.usersCollection = 'users';
    this.initializeDb();
  }

  initializeDb() {
    try {
      this.db = getFirestore();
      console.log('✅ UserService: Firestore database connected');
    } catch (error) {
      console.error('❌ UserService: Failed to initialize Firestore:', error.message);
      throw error;
    }
  }

  /**
   * Create a new user document in Firestore
   * @param {string} uid - Firebase Auth UID
   * @param {Object} userData - User data from Google
   * @returns {Promise<Object>} - Created user document
   */
  async createUser(uid, userData) {
    try {
      if (!this.db) {
        throw new Error('Firestore database not initialized');
      }

      const userDoc = {
        role: 'user',
        GoogleDisplayName: userData.displayName || userData.name || '',
        GoogleProfilePictureURL: userData.photoURL || userData.picture || '',
        firstTimeSetupComplete: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await this.db.collection(this.usersCollection).doc(uid).set(userDoc);
      
      console.log(`✅ User document created for UID: ${uid}`);
      return userDoc;
    } catch (error) {
      console.error('Error creating user document:', error);
      
      // If it's a Firestore connection error, try to reinitialize
      if (error.code === 5 || error.message.includes('NOT_FOUND')) {
        console.log('🔄 Attempting to reinitialize Firestore connection...');
        try {
          this.initializeDb();
          // Retry the operation once
          await this.db.collection(this.usersCollection).doc(uid).set(userDoc);
          console.log(`✅ User document created for UID: ${uid} (after retry)`);
          return userDoc;
        } catch (retryError) {
          console.error('❌ Retry failed:', retryError);
          throw retryError;
        }
      }
      
      throw error;
    }
  }

  /**
   * Get user document from Firestore
   * @param {string} uid - Firebase Auth UID
   * @returns {Promise<Object|null>} - User document or null if not found
   */
  async getUser(uid) {
    try {
      if (!this.db) {
        throw new Error('Firestore database not initialized');
      }

      const userDoc = await this.db.collection(this.usersCollection).doc(uid).get();
      
      if (userDoc.exists) {
        return { id: userDoc.id, ...userDoc.data() };
      }
      
      return null;
    } catch (error) {
      console.error('Error getting user document:', error);
      
      // If it's a Firestore connection error, try to reinitialize
      if (error.code === 5 || error.message.includes('NOT_FOUND')) {
        console.log('🔄 Attempting to reinitialize Firestore connection...');
        try {
          this.initializeDb();
          // Retry the operation once
          const userDoc = await this.db.collection(this.usersCollection).doc(uid).get();
          if (userDoc.exists) {
            return { id: userDoc.id, ...userDoc.data() };
          }
          return null;
        } catch (retryError) {
          console.error('❌ Retry failed:', retryError);
          throw retryError;
        }
      }
      
      throw error;
    }
  }

  /**
   * Get all users from Firestore
   * @returns {Promise<Array>} - Array of user documents
   */
  async getAllUsers() {
    try {
      if (!this.db) {
        throw new Error('Firestore database not initialized');
      }

      const usersSnapshot = await this.db.collection(this.usersCollection).get();
      const users = [];
      
      usersSnapshot.forEach(doc => {
        users.push({ 
          uid: doc.id, 
          ...doc.data() 
        });
      });

      console.log(`📋 Retrieved ${users.length} users from Firestore`);
      return users;
    } catch (error) {
      console.error('Error getting all users:', error);
      
      // If it's a Firestore connection error, try to reinitialize
      if (error.code === 5 || error.message.includes('NOT_FOUND')) {
        console.log('🔄 Attempting to reinitialize Firestore connection...');
        try {
          this.initializeDb();
          // Retry the operation
          const usersSnapshot = await this.db.collection(this.usersCollection).get();
          const users = [];
          
          usersSnapshot.forEach(doc => {
            users.push({ 
              uid: doc.id, 
              ...doc.data() 
            });
          });

          return users;
        } catch (retryError) {
          console.error('Retry failed:', retryError);
          throw retryError;
        }
      }
      
      throw error;
    }
  }

  /**
   * Update user document in Firestore
   * @param {string} uid - Firebase Auth UID
   * @param {Object} updates - Fields to update
   * @returns {Promise<Object>} - Updated user document
   */
  async updateUser(uid, updates) {
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date().toISOString()
      };

      await this.db.collection(this.usersCollection).doc(uid).update(updateData);
      
      console.log(`✅ User document updated for UID: ${uid}`);
      return updateData;
    } catch (error) {
      console.error('Error updating user document:', error);
      throw error;
    }
  }

  /**
   * Create or update user based on Google auth data
   * @param {string} uid - Firebase Auth UID
   * @param {Object} googleData - Data from Google authentication
   * @returns {Promise<Object>} - User document with role and update status
   */
  async handleUserSignIn(uid, googleData) {
    try {
      const existingUser = await this.getUser(uid);
      
      if (!existingUser) {
        // New user - create document
        const newUser = await this.createUser(uid, googleData);
        return {
          user: newUser,
          role: newUser.role,
          isNewUser: true
        };
      } else {
        // Existing user - check for updates
        const updates = {};
        let hasUpdates = false;

        // Check if display name changed
        const newDisplayName = googleData.displayName || googleData.name || '';
        if (newDisplayName && newDisplayName !== existingUser.GoogleDisplayName) {
          updates.GoogleDisplayName = newDisplayName;
          hasUpdates = true;
        }

        // Check if profile picture changed
        const newProfilePicture = googleData.photoURL || googleData.picture || '';
        if (newProfilePicture && newProfilePicture !== existingUser.GoogleProfilePictureURL) {
          updates.GoogleProfilePictureURL = newProfilePicture;
          hasUpdates = true;
        }

        // Update if there are changes
        if (hasUpdates) {
          await this.updateUser(uid, updates);
          console.log(`📝 Updated user profile for UID: ${uid}`, updates);
        }

        return {
          user: { ...existingUser, ...updates },
          role: existingUser.role,
          isNewUser: false,
          wasUpdated: hasUpdates
        };
      }
    } catch (error) {
      console.error('Error handling user sign in:', error);
      throw error;
    }
  }
}

// Create singleton instance
const userService = new UserService();

module.exports = userService;