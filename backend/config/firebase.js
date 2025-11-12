const admin = require('firebase-admin');

let firebaseApp;
let firestoreDb;

const initializeFirebase = () => {
  try {
    // Check if Firebase is already initialized
    if (firebaseApp) {
      return firebaseApp;
    }

    const serviceAccount = {
      type: process.env.FIREBASE_TYPE,
      project_id: process.env.FIREBASE_PROJECT_ID,
      private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
      private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      client_email: process.env.FIREBASE_CLIENT_EMAIL,
      client_id: process.env.FIREBASE_CLIENT_ID,
      auth_uri: process.env.FIREBASE_AUTH_URI,
      token_uri: process.env.FIREBASE_TOKEN_URI,
      auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
      client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
    };

    // Validate required environment variables
    if (!serviceAccount.project_id || !serviceAccount.private_key || !serviceAccount.client_email) {
      throw new Error('Missing required Firebase configuration. Please check your environment variables.');
    }

    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: serviceAccount.project_id,
      storageBucket: 'prof-file-63df5.firebasestorage.app',
    });

    // Initialize Firestore with the specific database name
    const databaseId = process.env.FIRESTORE_DATABASE_ID || 'proffiledata';
    
    try {
      const { Firestore } = require('@google-cloud/firestore');
      firestoreDb = new Firestore({
        projectId: serviceAccount.project_id,
        keyFilename: undefined, // Use service account credentials
        credentials: serviceAccount,
        databaseId: databaseId
      });
      console.log(`✅ Firestore initialized with database: ${databaseId}`);
    } catch (firestoreError) {
      console.warn('⚠️ Firestore initialization failed, using default:', firestoreError.message);
      firestoreDb = admin.firestore(); // Fallback to default database
    }

    console.log('✅ Firebase Admin initialized successfully');
    return firebaseApp;
  } catch (error) {
    console.error('❌ Firebase initialization failed:', error.message);
    throw error;
  }
};

const getFirebaseApp = () => {
  if (!firebaseApp) {
    return initializeFirebase();
  }
  return firebaseApp;
};

const getAuth = () => {
  const app = getFirebaseApp();
  return admin.auth();
};

const getFirestore = () => {
  if (!firestoreDb) {
    initializeFirebase();
  }
  return firestoreDb;
};

const getStorage = () => {
  const app = getFirebaseApp();
  return admin.storage();
};

const getBucket = () => {
  const storage = getStorage();
  return storage.bucket();
};

module.exports = {
  initializeFirebase,
  getFirebaseApp,
  getAuth,
  getFirestore,
  getStorage,
  getBucket,
  get bucket() {
    return getBucket();
  },
  admin,
};