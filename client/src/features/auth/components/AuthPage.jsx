import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';
import { api } from '../../../services/api';
import Brand from '../../../components/layout/Brand';
import DemoStrip from '../../../components/layout/DemoStrip';



// Real authentication form
export default function AuthPage({ register = false, user, loading, onAuth }) {
  const navigate = useNavigate();


  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();

    if (busy) return;

    const formData = new FormData(event.currentTarget);

    const data = Object.fromEntries(formData.entries());

    setBusy(true);
    setError('');

    try {
      const endpoint = register ? '/auth/register' : '/auth/login';

      // Send credentials to Express.
      const authenticatedUser = await api(endpoint, {
        method: 'POST',
        body: data,
      });

      // Save authenticated user in React state.
      onAuth(authenticatedUser);

      // Redirect to the server-authorized role.
      navigate(`/${authenticatedUser.role}`, {
        replace: true,
      });
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="public narrow" role="status">
        Checking your session...
      </main>
    );
  }

  if (user) {
    return <Navigate to={`/${user.role}`} replace />;
  }

  return (
    <>
      <DemoStrip />

      <div className="auth-page">
        <div className="auth-story">
          <Brand />

          <p className="eyebrow">THE RIGHT INFORMATION. AT THE RIGHT TIME.</p>

          <h1>
            One shared picture.
            <br />
            Every step of the response.
          </h1>

          <p>
            Request an ambulance, share your location and see the response progress
            across Bangladesh.
          </p>

          <div className="auth-disclosure">
            <ShieldCheck size={24} />
            <span>
              Service is being prepared for launch.
              <br />
              For real emergencies, call 999.
            </span>
          </div>

          <Link to="/">← Return home</Link>
        </div>

        <main className="auth-form">
          <p className="eyebrow">RAPIDRESCUE WORKSPACE</p>

          <h1>
            {register ? 'Create your account' : 'Welcome back.'}
          </h1>

          <p className="muted">
            {register
              ? 'Reporter and provider accounts can self-register.'
              : 'Sign in using your registered account credentials.'}
          </p>

          <form className="form" onSubmit={handleSubmit}>
            {register && (
              <label>
                Full name
                <input
                  type="text"
                  name="name"
                  placeholder="Enter your full name"
                  autoComplete="name"
                  maxLength={120}
                  required
                />
              </label>
            )}

            <label>
              Email address
              <input
                type="email"
                name="email"
                placeholder="Enter your email"
                autoComplete="username"
                maxLength={150}
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                name="password"
                placeholder="Enter your password"
                minLength={register ? 10 : 1}
                maxLength={100}
                autoComplete={register ? 'new-password' : 'current-password'}
                required
              />
            </label>

            {register && (
              <label>
                Account type
                <select name="role" defaultValue="reporter">
                  <option value="reporter">Reporter</option>

                  <option value="provider">
                    Ambulance provider (approval required)
                  </option>
                </select>
              </label>
            )}

            {error && (
              <div className="error" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            <div className="form-footer">
              <button
                className="primary"
                type="submit"
                disabled={busy}
                aria-busy={busy}
              >
                {busy
                  ? 'Please wait...'
                  : register
                    ? 'Create account'
                    : 'Log in'}

                {!busy && <ArrowRight size={16} />}
              </button>
            </div>
          </form>

          <p style={{ marginTop: 24 }}>
            {register
              ? 'Already have an account?'
              : 'Need an account?'}{' '}
            <Link to={register ? '/login' : '/register'}>
              {register ? 'Sign in' : 'Register'}
            </Link>
          </p>
        </main>
      </div>
    </>
  );
}
