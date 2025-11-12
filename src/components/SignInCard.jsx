import { useState, useEffect } from 'react';
import { signInWithPopup, signInWithRedirect, getRedirectResult } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { auth, googleProvider } from '../config/firebase';
import { useAuth } from '../hooks/useAuth';
import apiService from '../services/apiService';
import AnimatedDocumentPanel from './AnimatedDocumentPanel';
import '../css/SignInCard.css';
import googleLogo from '../assets/google-logo.png';
import Logo from '../assets/Capstone logo 1.png';

function SignInCard(){
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { setUserData } = useAuth();

  // Handle redirect result when component mounts
  useEffect(() => {
    const handleRedirectResult = async () => {
      try {
        const result = await getRedirectResult(auth);
        if (result) {
          setLoading(true);
          const user = result.user;
          
          // Get the ID token
          const idToken = await user.getIdToken();
          
          // Send the token to backend using centralized API service
          const data = await apiService.signInWithGoogle(idToken);
          
          if (data.success) {
            console.log('🎉 SignInCard - Login successful:', {
              userRole: data.data.user.role,
              isNewUser: data.data.isNewUser,
              userData: data.data.user
            });

            // Set user data with role in context
            setUserData(user, data.data.user.role, data.data.user);
            
            // Check if this is a new user or if profile is incomplete
            if (data.data.isNewUser) {
              console.log('👶 SignInCard - New user, redirecting to setup');
              // New user - redirect to first-time setup
              navigate('/first-time-setup');
            } else {
              // Existing user - redirect to appropriate dashboard
              const userRole = data.data.user.role;
              const roleRoutes = {
                'user': '/home',
                'sadmin': '/superadmin'
              };
              
              const redirectPath = roleRoutes[userRole] || '/home';
              console.log('🚀 SignInCard - Existing user, redirecting to:', {
                userRole,
                redirectPath,
                availableRoutes: roleRoutes
              });
              
              navigate(redirectPath);
            }
          } else {
            throw new Error(data.message || 'Authentication failed');
          }
        }
      } catch (error) {
        setError(error.message || 'Failed to complete sign in');
      } finally {
        setLoading(false);
      }
    };

    handleRedirectResult();
  }, [navigate, setUserData]);

  const handleGoogleSignIn = async () => {
    if (loading) return;
    
    setLoading(true);
    setError('');

    try {
      let result;
      
      try {
        // Try popup first
        result = await signInWithPopup(auth, googleProvider);
      } catch (popupError) {
        // Check if it's a COOP/popup blocked error
        if (popupError.code === 'auth/popup-blocked' || 
            popupError.code === 'auth/popup-closed-by-user' ||
            popupError.message.includes('Cross-Origin-Opener-Policy')) {
          
          // Fallback to redirect method
          await signInWithRedirect(auth, googleProvider);
          return; // The redirect will handle the rest
        }
        
        // If it's not a popup/COOP issue, re-throw the error
        throw popupError;
      }
      
      const user = result.user;
      
      // Get the ID token
      const idToken = await user.getIdToken();
      
      // Send the token to backend using centralized API service
      const data = await apiService.signInWithGoogle(idToken);
      
      if (data.success) {
        // Set user data with role in context
  setUserData(user, data.data.user.role, data.data.user);
        
        // Check if this is a new user or if profile is incomplete
        if (data.data.isNewUser) {
          // New user - redirect to first-time setup
          navigate('/first-time-setup');
        } else {
          // Existing user - redirect to appropriate dashboard
          const userRole = data.data.user.role;
          const roleRoutes = {
            'user': '/home',
            'sadmin': '/superadmin'
          };
          
          navigate(roleRoutes[userRole] || '/home');
        }
      } else {
        throw new Error(data.message || 'Authentication failed');
      }
      
    } catch (error) {
      // Provide more user-friendly error messages
      let errorMessage = 'Failed to sign in with Google';
      
      if (error.code === 'auth/popup-blocked') {
        errorMessage = 'Popup was blocked. Please allow popups for this site and try again.';
      } else if (error.code === 'auth/popup-closed-by-user') {
        errorMessage = 'Sign-in was cancelled. Please try again.';
      } else if (error.message.includes('Cross-Origin-Opener-Policy')) {
        errorMessage = 'Browser security settings are blocking sign-in. Please try refreshing the page.';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return(
    <div className="split-screen-container">
      {/* Left Panel - Animated Document Characters */}
      <div className="left-panel">
        <AnimatedDocumentPanel />
      </div>

      {/* Right Panel - Login Form */}
      <div className="right-panel">
        <div className="signin-card">
          <div className="login-header">
            <img src={Logo} alt="Prof-File Logo" className='dev-logo'/>
            <h1 className="header">Prof-File</h1>
            <span className="sub-header">An Automated Document Filler</span>
          </div>
          
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}
          
          <div 
            className={`SignIn-button ${loading ? 'loading' : ''}`}
            onClick={handleGoogleSignIn}
            style={{ 
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1 
            }}
          >
            <img src={googleLogo} alt="Google Logo" className='google-logo'/>
            <span>{loading ? 'Signing in...' : 'Sign In with Google'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SignInCard