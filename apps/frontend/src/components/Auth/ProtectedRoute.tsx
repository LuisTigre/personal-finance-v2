import React, { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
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
  } = useAuth();
  
  const [isEmailView, setIsEmailView] = useState(false);
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Clear messages when auth state changes
  useEffect(() => {
    setSuccess(null);
    setError(null);
  }, [isAuthenticated]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#020617]">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 border-4 border-blue-500/20 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const handleAuth = async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      setSuccess(null);
      setAuthLoading(true);

      if (isSignup && password !== confirmPassword) {
        setError('Passwords do not match.');
        setAuthLoading(false);
        return;
      }

      try {
        const { error: authError } = isSignup 
          ? await register(email, password, fullName) 
          : await login(email, password);
        
        if (authError) {
          if (authError.message.includes('Email not confirmed')) {
            setError('Please confirm your email. Check your inbox!');
          } else if (authError.message.includes('Invalid login credentials')) {
            setError('Invalid email or password.');
          } else {
            setError(authError.message);
          }
        } else if (isSignup) {
          setSuccess('Account created successfully! Please check your email to confirm (if applicable) and sign in.');
          setIsSignup(false);
          setPassword('');
          setConfirmPassword('');
        }
      } catch (err: any) {
        setError('An unexpected error occurred.');
      } finally {
        setAuthLoading(false);
      }
    };

    const handleGoogle = async () => {
      setError(null);
      try {
        const { error: authError } = await loginWithGoogle();
        if (authError) {
          if (authError.message.includes('provider is not enabled')) {
            setError('Google login is not yet configured in Supabase.');
          } else {
            setError(authError.message);
          }
        }
      } catch (err: any) {
        setError('Google login failed.');
      }
    };

    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#020617] text-white font-public-sans overflow-hidden">
        {/* Animated Background Blobs */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/20 rounded-full blur-[160px] animate-pulse" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/20 rounded-full blur-[160px] animate-pulse delay-700" />
        </div>
        
        <div className="relative z-10 flex flex-col items-center max-w-[420px] w-full px-6 text-center">
          {/* Brand Logo */}
          <div className="mb-8 group cursor-pointer">
            <div className={`w-16 h-16 bg-gradient-to-br ${isSignup ? 'from-emerald-500 via-teal-600 to-emerald-800' : 'from-blue-500 via-blue-600 to-indigo-700'} rounded-2xl flex items-center justify-center shadow-[0_0_50px_rgba(59,130,246,0.3)] transition-all duration-500`}>
              <span className="material-symbols-outlined text-[36px] text-white">
                {isSignup ? 'person_add' : 'account_balance_wallet'}
              </span>
            </div>
          </div>
          
          <h1 className="text-3xl font-extrabold tracking-tight mb-3 text-white">
            {isSignup ? 'Create Account' : 'Welcome Back'}
          </h1>
          
          <p className="text-[#94a3b8] text-base mb-8 font-medium opacity-80">
            {isSignup
              ? 'Join 5,000+ users mastering their finances.'
              : 'Sign in to access your secure command center.'}
          </p>

          <div className="w-full bg-white/[0.02] border border-white/[0.08] backdrop-blur-3xl rounded-[32px] p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.5)]">
            {!isEmailView ? (
              <div className="space-y-4">
                <button
                  onClick={handleGoogle}
                  className="w-full py-4 rounded-xl font-bold text-base bg-white text-[#020617] hover:bg-[#f8fafc] hover:-translate-y-0.5 transition-all duration-300 flex items-center justify-center gap-3 shadow-xl"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                    <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Continue with Google
                </button>

                <div className="flex items-center gap-4 py-2">
                  <div className="h-px flex-1 bg-white/[0.05]" />
                  <span className="text-[10px] font-black uppercase tracking-[3px] text-[#475569]">or</span>
                  <div className="h-px flex-1 bg-white/[0.05]" />
                </div>

                <div className="space-y-3">
                  <button
                    onClick={() => { setIsEmailView(true); setIsSignup(false); }}
                    className="w-full py-4 rounded-xl font-bold text-base border border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08] hover:-translate-y-0.5 transition-all duration-300 flex items-center justify-center gap-3"
                  >
                    <span className="material-symbols-outlined text-[20px]">login</span>
                    Sign in with Email
                  </button>
                  
                  <button
                    onClick={() => { setIsEmailView(true); setIsSignup(true); setError(null); setSuccess(null); }}
                    className="w-full py-4 rounded-xl font-bold text-base bg-blue-600/20 border border-blue-500/20 text-blue-400 hover:bg-blue-600/30 hover:-translate-y-0.5 transition-all duration-300 flex items-center justify-center gap-3"
                  >
                    <span className="material-symbols-outlined text-[20px]">person_add</span>
                    Create New Account
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAuth} className="space-y-5">
                {isSignup && (
                  <div className="text-left space-y-1.5 animate-in slide-in-from-top duration-300">
                    <label className="text-[10px] font-black uppercase tracking-[2px] text-[#64748b] ml-1">Full Name</label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-[#0f172a]/50 border border-white/[0.08] rounded-xl px-5 py-3.5 text-white focus:outline-none focus:border-blue-500/50 focus:bg-blue-500/[0.02] transition-all placeholder:text-[#475569]"
                      placeholder="Your name"
                    />
                  </div>
                )}

                <div className="text-left space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-[2px] text-[#64748b] ml-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#0f172a]/50 border border-white/[0.08] rounded-xl px-5 py-3.5 text-white focus:outline-none focus:border-blue-500/50 focus:bg-blue-500/[0.02] transition-all placeholder:text-[#475569]"
                    placeholder="name@example.com"
                  />
                </div>

                <div className="text-left space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-[2px] text-[#64748b] ml-1">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#0f172a]/50 border border-white/[0.08] rounded-xl px-5 py-3.5 text-white focus:outline-none focus:border-blue-500/50 focus:bg-blue-500/[0.02] transition-all placeholder:text-[#475569]"
                    placeholder="••••••••"
                  />
                </div>

                {isSignup && (
                  <div className="text-left space-y-1.5 animate-in slide-in-from-top duration-300">
                    <label className="text-[10px] font-black uppercase tracking-[2px] text-[#64748b] ml-1">Confirm Password</label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-[#0f172a]/50 border border-white/[0.08] rounded-xl px-5 py-3.5 text-white focus:outline-none focus:border-blue-500/50 focus:bg-blue-500/[0.02] transition-all placeholder:text-[#475569]"
                      placeholder="••••••••"
                    />
                  </div>
                )}

                {success && (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm font-bold animate-in fade-in zoom-in duration-300">
                    {success}
                  </div>
                )}

                {error && (
                  <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-bold animate-shake">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className={`w-full py-4 rounded-xl font-black text-lg ${isSignup ? 'bg-emerald-600 shadow-[0_20px_40px_-10px_rgba(16,185,129,0.3)]' : 'bg-blue-600 shadow-[0_20px_40px_-10px_rgba(37,99,235,0.4)]'} text-white hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300`}
                >
                  {authLoading ? (
                    <div className="w-6 h-6 border-[3px] border-white/20 border-t-white rounded-full animate-spin mx-auto" />
                  ) : (
                    isSignup ? 'Get Started' : 'Sign In'
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => { setIsEmailView(false); setError(null); }}
                  className="text-xs font-bold text-[#64748b] hover:text-white transition-colors"
                >
                  ← Other options
                </button>
              </form>
            )}
          </div>

          <div className="mt-8 text-sm font-bold text-[#64748b]">
            {isSignup ? (
              <span>
                Already have an account?{' '}
                <button 
                  onClick={() => { setIsSignup(false); setError(null); }}
                  className="text-white hover:text-blue-400 transition-colors"
                >
                  Sign In
                </button>
              </span>
            ) : (
              <span>
                Don't have an account?{' '}
                <button 
                  onClick={() => { setIsSignup(true); setError(null); }}
                  className="text-white hover:text-blue-400 transition-colors"
                >
                  Sign Up
                </button>
              </span>
            )}
          </div>
          
          <div className="mt-10 flex items-center gap-3 px-5 py-2 bg-white/[0.02] border border-white/[0.05] rounded-full">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_12px_rgba(34,197,94,0.6)]" />
            <p className="text-[10px] text-[#475569] uppercase tracking-[2.5px] font-black">
              SUPABASE SECURE AUTH
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;
