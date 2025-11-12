import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

/**
 * PostLoginRedirect Component
 * Smart redirect after login based on user role and profile completeness
 * 
 * IMPORTANT: This component should only be used at the root "/" route
 * as a final fallback when other routing guards are in place.
 * 
 * Prevents infinite loops by:
 * 1. Delegating profile completeness checks to ProtectedRoute
 * 2. Using consistent role-based redirect logic with RoleBasedRedirect
 * 3. Never triggering multiple redirects in succession
 */
const PostLoginRedirect = () => {
  const { user, userRole, loading } = useAuth();

  // While loading authentication state, show nothing
  // (ProtectedRoute will show loading screen)
  if (loading) {
    return null;
  }

  // If not authenticated, redirect to signin
  if (!user) {
    return <Navigate to="/signInPage" replace />;
  }

  // Redirect based on role - same as RoleBasedRedirect to maintain consistency
  const redirectPaths = {
    'sadmin': '/superadmin',
    'user': '/home'
  };

  const redirectPath = redirectPaths[userRole] || '/home';

  console.log('🎯 PostLoginRedirect - Final fallback redirect:', {
    userRole,
    redirectPath,
    timestamp: new Date().toISOString()
  });

  return <Navigate to={redirectPath} replace />;
};

export default PostLoginRedirect;
