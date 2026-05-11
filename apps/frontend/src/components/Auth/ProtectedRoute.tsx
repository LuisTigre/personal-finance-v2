import React from 'react';
import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface ProtectedRouteProps {
  children: ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const {
    isAuthenticated,
    loading,
    login,
    register,
    loginWithGoogle,
    isGoogleLoginEnabled,
  } = useAuth();
  const location = useLocation();
  const isSignupPage = location.pathname === '/signup';

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#010810]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (isAuthenticated && isSignupPage) {
    return <Navigate to="/" replace />;
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#050b14] text-white font-manrope">
        {/* Background Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none" />
        
        <div className="relative z-10 flex flex-col items-center max-w-md w-full px-6 text-center">
          <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-3xl flex items-center justify-center shadow-2xl mb-8 transform hover:rotate-6 transition-transform duration-500">
            <span className="material-symbols-outlined text-[42px] text-white">account_balance_wallet</span>
          </div>
          
          <h1 className="text-4xl font-extrabold tracking-tight mb-3 bg-clip-text text-transparent bg-gradient-to-b from-white to-white/60">
            {isSignupPage ? 'Create Your Account' : 'Personal Finance v2'}
          </h1>
          
          <p className="text-[#8a94a6] text-lg mb-10 leading-relaxed">
            {isSignupPage
              ? 'Create an account with Google or email. Your profile will be provisioned automatically after first sign-in.'
              : 'Your personal financial command center. Secure, private, and powerful.'}
          </p>

          <div className="w-full space-y-3">
            <button
              onClick={loginWithGoogle}
              disabled={!isGoogleLoginEnabled}
              className={`w-full py-4 rounded-2xl font-bold text-lg transition-all duration-200 flex items-center justify-center gap-3 ${
                isGoogleLoginEnabled
                  ? 'bg-white text-black shadow-[0_0_30px_rgba(255,255,255,0.2)] hover:bg-gray-100 hover:scale-[1.02] active:scale-[0.98]'
                  : 'bg-white/15 text-white/70 cursor-not-allowed border border-white/20'
              }`}
            >
              <span className="text-[20px] font-black">G</span>
              {isSignupPage ? 'Create Account With Google' : 'Continue With Google'}
            </button>

            {!isGoogleLoginEnabled && (
              <p className="text-xs text-amber-300/90 px-1">
                Google sign-in is disabled in local setup. Set VITE_ENABLE_GOOGLE_LOGIN=true after configuring Keycloak Google IdP client credentials.
              </p>
            )}

            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] font-bold uppercase tracking-[2px] text-[#4e617d]">or</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <button
              onClick={isSignupPage ? register : login}
              className="w-full py-4 rounded-2xl font-bold text-lg border border-white/10 bg-transparent text-white hover:bg-white/[0.04] hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-3"
            >
              {isSignupPage ? 'Create Account With Email' : 'Sign In With Email'}
              <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
            </button>
          </div>

          <div className="mt-6 text-sm text-[#8a94a6]">
            {isSignupPage ? (
              <span>
                Already have an account?{' '}
                <Link to="/" className="font-bold text-white hover:text-blue-300 transition-colors">
                  Sign in
                </Link>
              </span>
            ) : (
              <span>
                Need an account?{' '}
                <Link to="/signup" className="font-bold text-white hover:text-blue-300 transition-colors">
                  Create one
                </Link>
              </span>
            )}
          </div>
          
          <p className="mt-8 text-[12px] text-[#4e617d] uppercase tracking-[2px] font-bold">
            Secure Authentication Via Keycloak (Build: 2026-05-10 23:51)
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;
