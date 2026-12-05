import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api } from '../services/api';
import { connectRealtime } from '../services/realtime';
import HomePage from '../features/home/pages/Home';
import AboutPage from '../features/home/pages/About';
import Login from '../features/auth/pages/Login';
import Register from '../features/auth/pages/Register';
import Reporter from '../features/reporter/pages/Reporter';
import Incident from '../features/reporter/pages/Incident';
import HistoryPage from '../features/reporter/pages/History';
import DriverPage from '../features/driver/pages/Driver';
import PaymentResult from '../features/payments/pages/PaymentResult';
import ProtectedPage from './ProtectedRoute';

const roles = ['reporter', 'driver', 'provider', 'admin'];

// Main public application
export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore the server session after refreshing the page.
  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const currentUser = await api('/auth/me');

        if (active) {
          setUser(currentUser);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadSession();

    return () => {
      active = false;
    };
  }, []);

  // Socket.IO makes offers and incident updates feel immediate.
  // Existing page polling remains the fallback during network interruptions.
  useEffect(() => {
    if (!user?.id) return undefined;
    return connectRealtime((event) => {
      if (event === 'connected' || event === 'dispatch:changed') {
        window.dispatchEvent(new Event('rr:dispatch'));
      }
      if (event !== 'dispatch:changed') {
        window.dispatchEvent(new Event('rr:refresh'));
      }
    });
  }, [user?.id]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage user={user} />} />

        <Route path="/about" element={<AboutPage />} />
        <Route path="/demo" element={<Navigate to="/about" replace />} />
        <Route path="/payment/result" element={<PaymentResult />} />

        <Route
          path="/login"
          element={<Login user={user} loading={loading} onAuth={setUser} />}
        />

        <Route
          path="/register"
          element={
            <Register user={user} loading={loading} onAuth={setUser} />
          }
        />

        {roles.map((role) => (
          <Route
            key={role}
            path={`/${role}`}
            element={
              <ProtectedPage
                user={user}
                loading={loading}
                role={role}
                onLogout={() => setUser(null)}
              />
            }
          >
            {role === 'reporter' && (
              <>
                <Route index element={<Reporter />} />

                <Route path="history" element={<HistoryPage />} />

                <Route path="emergencies/:id" element={<Incident />} />
              </>
            )}
          </Route>
        ))}
        <Route path="/driver-preview" element={<DriverPage preview />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
