import { useEffect, useState, useContext, useCallback } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../config/firebase';
import { AuthContext } from './AuthContextProvider';
import { buildApiUrl } from '../utils/apiConfig';

const USER_DATA_ENDPOINT = buildApiUrl('/api/auth/user-data');
let ongoingFetch = null; // Cache ongoing fetch to prevent duplicates

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(null);
  const [firstTimeSetupComplete, setFirstTimeSetupComplete] = useState(null);

  const evaluateUserDataResponse = useCallback(async (response, tokenRole) => {
    if (response.ok) {
      const result = await response.json();
      const profile = result.data?.user || null;
      const firestoreRole = profile?.role || tokenRole || 'user';
      const setupComplete = profile?.firstTimeSetupComplete || false;

      console.log('🔥 AuthContext - Role from Firestore:', {
        firestoreRole,
        tokenRole,
        usingRole: firestoreRole,
        firstTimeSetupComplete: setupComplete,
        userData: result.data?.user,
        fullResponse: result
      });

      return { role: firestoreRole, profile, firstTimeSetupComplete: setupComplete };
    }

    let errorData = {};
    try {
      errorData = await response.json();
    } catch (err) {
      console.warn('⚠️ AuthContext - Failed to parse error response:', err);
    }

    const rawMessage = errorData.message || errorData.error || '';
    const normalizedMessage = rawMessage.toLowerCase();

    if (
      response.status === 404 &&
      (
        (normalizedMessage.includes('user') && normalizedMessage.includes('not found')) ||
        normalizedMessage.includes('profile not found')
      )
    ) {
      console.error('🚨 AuthContext - User account not found, signing out');
      await signOut(auth);
      window.location.href = '/signInPage';
      return { role: null, profile: null, signedOut: true };
    }

    const fallbackRole = tokenRole || 'user';
    console.log('⚠️ AuthContext - Firestore fetch failed, status:', response.status, 'using fallback role:', fallbackRole, 'details:', errorData);

    return { role: fallbackRole, profile: null, firstTimeSetupComplete: false };
  }, []);

  const fetchAndStoreUserProfile = useCallback(async (firebaseUser) => {
    // If a fetch is already in progress for this user, return the existing promise
    if (ongoingFetch && ongoingFetch.uid === firebaseUser.uid) {
      console.log('⏳ AuthContext - Fetch already in progress for user:', firebaseUser.uid);
      return ongoingFetch.promise;
    }

    const fetchPromise = (async () => {
      const idTokenResult = await firebaseUser.getIdTokenResult();
      const tokenRole = idTokenResult.claims.role;
      const token = idTokenResult.token;

      console.log('👤 AuthContext - Token claims check:', {
        tokenRole,
        allClaims: idTokenResult.claims,
        tokenExpiry: new Date(idTokenResult.expirationTime)
      });

      const response = await fetch(USER_DATA_ENDPOINT, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      const { role, profile, signedOut, firstTimeSetupComplete: setupComplete } = await evaluateUserDataResponse(response, tokenRole);

      if (signedOut) {
        setUser(null);
        setUserRole(null);
        setUserProfile(null);
        setFirstTimeSetupComplete(null);
        return { role: null, profile: null, firstTimeSetupComplete: false };
      }

      setUserRole(role);
      setUserProfile(profile);
      setFirstTimeSetupComplete(setupComplete);
      return { role, profile, firstTimeSetupComplete: setupComplete };
    })();

    // Store the promise for deduplication
    ongoingFetch = { uid: firebaseUser.uid, promise: fetchPromise };

    // Clear the cache after fetch completes
    fetchPromise.finally(() => {
      if (ongoingFetch?.uid === firebaseUser.uid) {
        ongoingFetch = null;
      }
    });

    return fetchPromise;
  }, [evaluateUserDataResponse]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log('🔐 AuthContext - Auth state changed:', {
        user: user ? { uid: user.uid, email: user.email } : null
      });

      if (user) {
        try {
          const { role } = await fetchAndStoreUserProfile(user);
          if (role === null) {
            // User was signed out due to missing profile
            setLoading(false);
            return;
          }

          setUser(user);
        } catch (error) {
          console.log('⚠️ AuthContext - Error getting role, using default:', error);
          setUserRole('user');
          setUserProfile(null);
          setFirstTimeSetupComplete(null);
          setUser(user);
        }
      } else {
        console.log('🚪 AuthContext - User signed out');
        setUser(null);
        setUserRole(null);
        setUserProfile(null);
        setFirstTimeSetupComplete(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, [fetchAndStoreUserProfile]);

  const setUserData = (userData, role, profileData) => {
    setUser(userData);
    setUserRole(role);
    if (profileData !== undefined) {
      setUserProfile(profileData);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setUserRole(null);
    setUserProfile(null);
  };

  const refreshUserProfile = useCallback(async () => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) {
      setUserProfile(null);
      return null;
    }

    try {
      const { profile, role } = await fetchAndStoreUserProfile(firebaseUser);
      if (role === null) {
        return null;
      }

      return profile;
    } catch (error) {
      console.log('⚠️ AuthContext - Error refreshing user profile:', error);
      return null;
    }
  }, [fetchAndStoreUserProfile]);

  const hasRole = (requiredRole) => {
    if (!userRole) return false;
    
    const roleHierarchy = {
      'user': 1,
      'admin': 2,
      'sadmin': 3
    };
    
    const userLevel = roleHierarchy[userRole] || 0;
    const requiredLevel = roleHierarchy[requiredRole] || 0;
    
    return userLevel >= requiredLevel;
  };

  const isRole = (role) => {
    return userRole === role;
  };

  const value = {
    user,
    userRole,
    loading,
    logout,
    setUserData,
    userProfile,
    refreshUserProfile,
    firstTimeSetupComplete,
    hasRole,
    isRole
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook to use the AuthContext
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};