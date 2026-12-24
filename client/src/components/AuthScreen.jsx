import { useState } from 'react';
import { LockKeyhole, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthScreen() {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [slowWakeNotice, setSlowWakeNotice] = useState(false);

  const isSignup = mode === 'signup';

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    setSlowWakeNotice(false);
    const wakeTimer = setTimeout(() => setSlowWakeNotice(true), 3500);

    try {
      if (isSignup) {
        await signup({ name, email, password });
      } else {
        await login({ email, password });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      clearTimeout(wakeTimer);
      setSlowWakeNotice(false);
      setSubmitting(false);
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
  }

  return (
    <div className="auth-shell">
      <div className="auth-glow" aria-hidden="true" />
      <div className="auth-layout">
        <section className="auth-hero">
          <div className="brand-pill">
            <ShieldCheck size={16} />
            <span>Zero Phone Number Sharing</span>
          </div>
          <h1>
            Chat with anyone using a <span>5-digit Unique ID</span>.
          </h1>
          <p className="auth-subtitle">
            Sign up or log in to receive your personal 5-digit ID. Click{' '}
            <strong>Connect</strong>, enter someone&apos;s ID, and start messaging
            instantly without exposing your contact number.
          </p>

          <div className="auth-steps">
            <div className="auth-step">
              <div className="step-num">1</div>
              <div>
                <strong>Create Account or Log In</strong>
                <p>No phone number asked — just your display name, email, and password.</p>
              </div>
            </div>
            <div className="auth-step">
              <div className="step-num">2</div>
              <div>
                <strong>Get Your 5-Digit Unique ID</strong>
                <p>Receive a permanent numeric ID like #48291 tied to your profile.</p>
              </div>
            </div>
            <div className="auth-step">
              <div className="step-num">3</div>
              <div>
                <strong>Press Connect &amp; Chat Live</strong>
                <p>Enter any person&apos;s 5-digit ID and talk in real time.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="auth-card" aria-label="Authentication form">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={isSignup}
              className={`auth-tab ${isSignup ? 'active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              <UserPlus size={16} />
              Sign Up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isSignup}
              className={`auth-tab ${!isSignup ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              <LockKeyhole size={16} />
              Log In
            </button>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            {isSignup && (
              <label className="field">
                <span>Display Name</span>
                <input
                  type="text"
                  placeholder="e.g. Aarav Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={40}
                  required
                  autoFocus
                />
              </label>
            )}

            <label className="field">
              <span>Email Address (private — only for login)</span>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus={!isSignup}
              />
            </label>

            <label className="field">
              <span>Password</span>
              <input
                type="password"
                placeholder={isSignup ? 'At least 6 characters' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </label>

            {error && (
              <div className="error-banner" role="alert">
                {error}
              </div>
            )}

            {slowWakeNotice && (
              <div className="wake-banner" role="status">
                Waking up free cloud server — first request can take ~30 seconds...
              </div>
            )}

            <button type="submit" className="btn-primary full-width" disabled={submitting}>
              <Sparkles size={16} />
              {submitting
                ? isSignup
                  ? 'Generating your 5-digit ID...'
                  : 'Signing in...'
                : isSignup
                  ? 'Sign Up & Get 5-Digit ID'
                  : 'Log In to Chat'}
            </button>
          </form>

          <p className="auth-footnote">
            Multi-tab friendly: open a second browser tab to register another user and test
            connecting by 5-digit ID right away.
          </p>
        </section>
      </div>
    </div>
  );
}
