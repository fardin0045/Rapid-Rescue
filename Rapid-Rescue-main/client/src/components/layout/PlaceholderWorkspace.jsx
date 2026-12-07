import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import Brand from './Brand';
import DemoStrip from './DemoStrip';

// Temporary signed-in workspace
export default function WorkspacePage({ user, onLogout }) {
  const navigate = useNavigate();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const roleTitles = {
    reporter: 'Reporter Dashboard',
    driver: 'Driver Dashboard',
    provider: 'Provider Dashboard',
    admin: 'Admin Control Center',
  };

  async function handleLogout() {
    setBusy(true);
    setError('');

    try {
      await api('/auth/logout', {
        method: 'POST',
      });

      onLogout();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <DemoStrip />

      <main className="public narrow">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
            marginBottom: 50,
          }}
        >
          <Brand />

          <button onClick={handleLogout} disabled={busy}>
            <LogOut size={16} />
            {busy ? 'Signing out...' : 'Sign out'}
          </button>
        </div>

        <p className="eyebrow">AUTHENTICATED WORKSPACE</p>

        <h1>{roleTitles[user.role]}</h1>

        <div className="panel">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: 20,
            }}
          >
            <CheckCircle2 size={27} color="#137B70" />

            <div>
              <h2 style={{ margin: 0 }}>Login Successful</h2>

              <p className="muted" style={{ margin: 0 }}>
                Your account session is active.
              </p>
            </div>
          </div>

          <p>
            <strong>Name:</strong> {user.name}
          </p>

          <p>
            <strong>Email:</strong> {user.email}
          </p>

          <p>
            <strong>Role:</strong>{' '}
            <span className="badge good">{user.role}</span>
          </p>

          <hr />

          <h3>Authentication connected</h3>

          <p className="muted">
            Your account is stored in MongoDB Atlas. Express manages your
            authenticated session.
          </p>

          {user.role === 'provider' && (
            <p className="muted">
              Your provider account requires administrator approval before
              participating in fleet operations.
            </p>
          )}

          <div className="credential-note">
            The administrative dashboard is planned for a later release. Reporter, driver and provider workflows are available now.
          </div>
        </div>

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}

        <div className="button-row">
          <Link className="button" to="/">
            Return home
          </Link>
        </div>
      </main>
    </>
  );
}
