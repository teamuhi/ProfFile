
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import SignInCard from '../components/SignInCard';
import '../App.css';

function SignInPage() {
  const { user, loading } = useAuth();

  // If user is already logged in, redirect to home
  if (!loading && user) {
    console.log('🚫 SignInPage - User already logged in, redirecting to home');
    return <Navigate to="/" replace />;
  }

  // Show loading while checking auth
  if (loading) {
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

  return (
    <div className="signIn-container">
      <div className="overlay"></div>
      <SignInCard />
    </div>
  ) 
}

export default SignInPage
