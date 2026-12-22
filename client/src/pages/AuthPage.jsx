import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Icon } from '../icons.jsx';

export default function AuthPage({ mode, onAuth }) {
  const isSignup = mode === 'signup';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!email.trim() || !password) return setError('Email and password are required.');
    setBusy(true);
    setError('');
    try {
      const { user } = await api(`/auth/${mode}`, { method: 'POST', body: { email, password } });
      onAuth(user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <section className="auth-panel">
        <header className="auth-brand">
          <h1 className="wordmark">Todolist</h1>
          <p className="tagline">do cool stuff!</p>
        </header>
        <form className="auth-form" onSubmit={submit} noValidate>
          <h2>{isSignup ? 'Make an account' : 'Log in to your lists'}</h2>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error}
              autoFocus
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!error}
            />
          </label>
          {isSignup && <p className="hint">At least 8 characters.</p>}
          {error && (
            <p className="form-error" role="alert">
              <Icon name="alert" size={18} />
              {error}
            </p>
          )}
          <button className="btn-primary" disabled={busy}>
            {busy ? 'One sec…' : isSignup ? 'Sign up' : 'Log in'}
          </button>
          <p className="switch">
            {isSignup ? 'Already have an account? ' : 'New here? '}
            <Link to={isSignup ? '/login' : '/signup'} onClick={() => setError('')}>
              {isSignup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </form>
      </section>

      <div className="hero-photo" role="img" aria-label="Black and white photo of a skater popping an ollie in front of a graffiti wall" />
    </main>
  );
}
