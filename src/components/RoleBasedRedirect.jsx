import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const RoleBasedRedirect = () => {
  const { user, userRole, loading } = useAuth();

  console.log('🔄 RoleBasedRedirect - Debug Info:', {
    loading,
    user: user ? { uid: user.uid, email: user.email } : null,
    userRole,
    currentPath: window.location.pathname
  });

  // Show loading while determining user role
  if (loading) {
    console.log('⏳ RoleBasedRedirect - Still loading auth state');
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontSize: '18px'
      }}>
        Loading...
      </div>
    );
  }

  // Redirect based on user role
  const redirectPaths = {
    'sadmin': '/superadmin',
    'user': '/home'
  };

  const redirectPath = redirectPaths[userRole] || '/home';
  
  console.log('🎯 RoleBasedRedirect - Redirecting:', {
    userRole,
    redirectPath,
    availablePaths: redirectPaths,
    currentPath: window.location.pathname,
    timestamp: new Date().toISOString()
  });
  
  return <Navigate to={redirectPath} replace />;
};

export default RoleBasedRedirect;