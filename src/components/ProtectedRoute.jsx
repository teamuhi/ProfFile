import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useState, useEffect } from 'react';

const ProtectedRoute = ({ children, requiredRole, allowedRoles, redirectTo = '/signInPage', skipProfileCheck = false, isRootRoute = false }) => {
  // eslint-disable-next-line no-unused-vars
  const { user, userRole, loading, userProfile, firstTimeSetupComplete } = useAuth();
  const location = useLocation();
  const [profileLoading, setProfileLoading] = useState(true);

  // Check profile completion whenever auth state changes
  useEffect(() => {
    // Skip evaluation if still loading auth
    if (loading) {
      return;
    }

    // If user not authenticated, no profile to check
    if (!user) {
      console.log('❌ ProtectedRoute - Not authenticated, skipping profile check');
      setProfileLoading(false);
      return;
    }

    // If skipProfileCheck is enabled (like on /first-time-setup), skip
    if (skipProfileCheck) {
      console.log('✅ ProtectedRoute - skipProfileCheck=true, skipping profile evaluation');
      setProfileLoading(false);
      return;
    }

    // Mark loading as done - we're relying on firstTimeSetupComplete now
    setProfileLoading(false);
    console.log('✅ ProtectedRoute - Profile loading complete, using firstTimeSetupComplete:', {
      firstTimeSetupComplete,
      currentPath: location.pathname
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading, skipProfileCheck, firstTimeSetupComplete]);

  // Show loading while checking authentication
  if (loading || profileLoading) {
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

  // If not authenticated, redirect to sign in
  if (!user) {
    console.log('🚫 ProtectedRoute - Redirecting: not authenticated', { redirectTo });
    return <Navigate to={redirectTo} replace />;
  }

  // SPECIAL HANDLING: Root route (/) - Check firstTimeSetupComplete flag first
  if (isRootRoute && location.pathname === '/') {
    console.log('🎯 ProtectedRoute - Root route handler:', {
      userRole,
      firstTimeSetupComplete,
      isRootRoute
    });

    // If first-time setup is not complete, redirect to first-time setup page
    if (firstTimeSetupComplete === false) {
      console.log('🔄 ProtectedRoute - Root route: First-time setup not complete, redirecting to /first-time-setup');
      return <Navigate to="/first-time-setup" replace />;
    }

    // First-time setup complete - redirect based on role
    const roleRoutes = {
      'user': '/home',
      'sadmin': '/superadmin'
    };
    const redirectPath = roleRoutes[userRole] || '/home';
    console.log('🔄 ProtectedRoute - Root route: Setup complete, redirecting to:', {
      userRole,
      redirectPath,
      firstTimeSetupComplete
    });
    return <Navigate to={redirectPath} replace />;
  }

  // Special handling for first-time setup page
  if (location.pathname === '/first-time-setup') {
    // Only allow if skipProfileCheck is true
    if (!skipProfileCheck) {
      console.log('🚫 ProtectedRoute - First-time setup accessed without skipProfileCheck');
      return <Navigate to="/" replace />;
    }
    
    // If setup is already complete, redirect to appropriate dashboard
    if (firstTimeSetupComplete === true) {
      const roleRoutes = {
        'user': '/home',
        'sadmin': '/superadmin'
      };
      const redirectPath = roleRoutes[userRole] || '/home';
      console.log('✅ ProtectedRoute - Setup already complete, redirecting to dashboard');
      return <Navigate to={redirectPath} replace />;
    }
    
    // ✅ Allow FirstTimeSetup to run and save profile
    console.log('✅ ProtectedRoute - Allowing access to /first-time-setup');
    return children;
  }

  // For all OTHER routes: Only check if setup is complete if NOT root route
  // If setup is not complete, redirect to first-time-setup
  if (firstTimeSetupComplete === false && location.pathname !== '/' && location.pathname !== '/first-time-setup') {
    console.log('🔄 ProtectedRoute - Setup not complete, redirecting to /first-time-setup', {
      currentPath: location.pathname,
      firstTimeSetupComplete
    });
    return <Navigate to="/first-time-setup" replace />;
  }

  // Check role-based access
  if (requiredRole) {
    // Role hierarchy: sadmin can access everything, user can only access user routes
    const roleHierarchy = {
      'user': 1,
      'sadmin': 2
    };
    
    const userLevel = roleHierarchy[userRole] || 0;
    const requiredLevel = roleHierarchy[requiredRole] || 0;
    
    console.log('🔒 ProtectedRoute - Role check (hierarchy):', {
      userRole,
      requiredRole,
      hasAccess: userLevel >= requiredLevel
    });
    
    if (userLevel < requiredLevel) {
      // Redirect based on user's actual role
      const defaultRoutes = {
        'user': '/home',
        'sadmin': '/superadmin'
      };
      
      const redirectPath = defaultRoutes[userRole] || '/home';
      console.log('❌ ProtectedRoute - Access denied by role hierarchy, redirecting to:', redirectPath);
      return <Navigate to={redirectPath} replace />;
    }
  }

  // Check if user role is in allowed roles array (STRICT - no hierarchy)
  if (allowedRoles && !allowedRoles.includes(userRole)) {
    console.log('❌ ProtectedRoute - Role not in allowed list:', {
      userRole,
      allowedRoles,
      currentPath: location.pathname
    });
    const defaultRoutes = {
      'user': '/home',
      'sadmin': '/superadmin'
    };
    
    return <Navigate to={defaultRoutes[userRole] || '/home'} replace />;
  }

  // User has access, render the component
  console.log('✅ ProtectedRoute - Access granted');
  return children;
};

export default ProtectedRoute;
