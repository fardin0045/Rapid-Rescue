import { Navigate } from 'react-router-dom';
import ReporterWorkspace from '../features/reporter/layout/ReporterLayout';
import DriverPage from '../features/driver/pages/Driver';
import ProviderDashboard from '../features/provider/pages/ProviderDashboard';
import AdminDashboard from '../features/admin/pages/AdminDashboard';

export default function ProtectedPage({ user, loading, role, onLogout }) {
  if (loading) return <main className="public narrow" role="status">Checking your session…</main>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />;
  if (role === 'reporter') return <ReporterWorkspace user={user} onLogout={onLogout} />;
  if (role === 'driver') return <DriverPage user={user} onLogout={onLogout} />;
  if (role === 'provider') return <ProviderDashboard user={user} onLogout={onLogout} />;
  if (role === 'admin') return <AdminDashboard user={user} onLogout={onLogout} />;
  return <Navigate to="/" replace />;
}
