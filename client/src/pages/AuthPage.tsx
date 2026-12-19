import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';

type AuthMode = 'login' | 'register';
type AuthStep = 'email' | 'password';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage() {
  const { signIn, register, resetPassword, isConfigured } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [step, setStep] = useState<AuthStep>('email');

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isRegister = mode === 'register';

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setStep('email');
    setPassword('');
    setError(null);
    setNotice(null);
  }

  function handleEditEmail() {
    setStep('email');
    setPassword('');
    setError(null);
    setNotice(null);
  }

  function handleEmailContinue(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isConfigured) {
      setError('Firebase is not configured yet. Add your VITE_FIREBASE_* keys to client/.env.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setEmail(trimmedEmail);
    setStep('password');
  }

  async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isConfigured) {
      setError('Firebase is not configured yet. Add your VITE_FIREBASE_* keys to client/.env.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(email.trim(), password, name);
      } else {
        await signIn(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotPassword() {
    setError(null);
    setNotice(null);

    if (!isConfigured) {
      setError('Firebase is not configured yet. Add your VITE_FIREBASE_* keys to client/.env.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address first.');
      return;
    }

    setSendingReset(true);
    try {
      await resetPassword(trimmedEmail);
      setNotice(`Password reset link sent to ${trimmedEmail}. Check your inbox.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send password reset email.');
    } finally {
      setSendingReset(false);
    }
  }

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#212121] text-[#ececec]">
      {/* Top Minimal Brand Header (ChatGPT style) */}
      <header className="flex h-16 shrink-0 items-center justify-between px-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="sm" />
          <span className="text-base font-semibold tracking-tight text-white">Super AI</span>
        </div>

        <button
          type="button"
          onClick={() => switchMode(isRegister ? 'login' : 'register')}
          className="rounded-full border border-white/15 px-4 py-1.5 text-xs font-medium text-neutral-200 transition-colors hover:bg-white/10"
        >
          {isRegister ? 'Log in' : 'Sign up'}
        </button>
      </header>

      {/* Centered Auth Column */}
      <main className="flex flex-1 flex-col items-center justify-center px-5 pb-10">
        <div className="w-full max-w-[360px]">
          <div className="mb-8 text-center">
            <h1 className="text-[28px] font-semibold tracking-tight text-white sm:text-[32px]">
              {step === 'email'
                ? isRegister
                  ? 'Create an account'
                  : 'Welcome back'
                : isRegister
                  ? 'Finish your account'
                  : 'Enter your password'}
            </h1>
            <p className="mt-2 text-sm text-neutral-400">
              {step === 'email'
                ? isRegister
                  ? 'Think deeper with your personal wisdom companion.'
                  : 'Sign in to continue your conversations.'
                : isRegister
                  ? 'Set a password to protect your private workspace.'
                  : 'Enter your password to access Super AI.'}
            </p>
          </div>

          {!isConfigured && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="font-medium text-amber-100">Firebase setup required</p>
                <p className="mt-0.5 text-amber-200/80">
                  Add your <code className="rounded bg-black/30 px-1 py-0.5">VITE_FIREBASE_*</code>{' '}
                  keys to <code className="rounded bg-black/30 px-1 py-0.5">client/.env</code> (or
                  Vercel env vars) to enable login.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{notice}</span>
            </div>
          )}

          {step === 'email' ? (
            <form onSubmit={handleEmailContinue} className="space-y-4" noValidate>
              <div>
                <label htmlFor="auth-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  required
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-13 w-full rounded-full border border-white/15 bg-transparent px-5 text-base text-white placeholder-neutral-500 transition-colors focus:border-white/70 focus:outline-none sm:text-sm"
                />
              </div>

              <button
                type="submit"
                className="flex h-13 w-full items-center justify-center rounded-full bg-white px-5 text-sm font-medium text-[#0d0d0d] transition-all hover:bg-neutral-200 active:scale-[0.99]"
              >
                Continue
              </button>
            </form>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="space-y-3.5" noValidate>
              {/* Locked Email Pill with Edit button (ChatGPT style) */}
              <div className="flex h-13 items-center justify-between gap-2 rounded-full border border-white/15 bg-[#2a2a2a]/60 pr-3 pl-5">
                <span className="truncate text-sm text-neutral-200">{email}</span>
                <button
                  type="button"
                  onClick={handleEditEmail}
                  disabled={submitting}
                  className="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium text-neutral-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
                >
                  Edit
                </button>
              </div>

              {isRegister && (
                <div>
                  <label htmlFor="auth-name" className="sr-only">
                    Full name (optional)
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Full name (optional)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={submitting}
                    className="h-13 w-full rounded-full border border-white/15 bg-transparent px-5 text-base text-white placeholder-neutral-500 transition-colors focus:border-white/70 focus:outline-none disabled:opacity-60 sm:text-sm"
                  />
                </div>
              )}

              <div className="relative">
                <label htmlFor="auth-password" className="sr-only">
                  Password
                </label>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  autoFocus
                  required
                  placeholder={isRegister ? 'Password (min. 6 characters)' : 'Password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  className="h-13 w-full rounded-full border border-white/15 bg-transparent pr-12 pl-5 text-base text-white placeholder-neutral-500 transition-colors focus:border-white/70 focus:outline-none disabled:opacity-60 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-1.5 flex w-10 items-center justify-center rounded-full text-neutral-400 transition-colors hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {!isRegister && (
                <div className="flex justify-end px-2">
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    disabled={sendingReset || submitting}
                    className="text-xs font-medium text-neutral-400 transition-colors hover:text-white disabled:opacity-50"
                  >
                    {sendingReset ? 'Sending reset link…' : 'Forgot password?'}
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 flex h-13 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-[#0d0d0d] transition-all hover:bg-neutral-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{isRegister ? 'Creating account…' : 'Signing in…'}</span>
                  </>
                ) : (
                  <span>{isRegister ? 'Create account' : 'Continue'}</span>
                )}
              </button>
            </form>
          )}

          {/* Bottom Mode Switch */}
          <p className="mt-6 text-center text-sm text-neutral-400">
            {isRegister ? 'Already have an account? ' : "Don't have an account? "}
            <button
              type="button"
              onClick={() => switchMode(isRegister ? 'login' : 'register')}
              className="font-medium text-white underline-offset-4 transition-colors hover:underline"
            >
              {isRegister ? 'Log in' : 'Sign up'}
            </button>
          </p>
        </div>
      </main>

      <footer className="shrink-0 px-5 pb-6 text-center text-xs text-neutral-500">
        Think Deeper. Learn Smarter. Live Wiser.
      </footer>
    </div>
  );
}
