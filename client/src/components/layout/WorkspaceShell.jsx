import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  ArrowLeft,
  Building2,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PhoneCall,
  ShieldCheck,
  Users,
  X,
  Wallet,
  FileText,
  CreditCard,
} from 'lucide-react';
import Brand from './Brand';
import { api } from '../../services/api';
import '../../styles/dashboard.css';

const navigation = {
  reporter: [
    { tab: 'request', label: 'Get ambulance help', Icon: Activity },
    { tab: 'history', label: 'My requests', Icon: History },
  ],
  provider: [
    { tab: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { tab: 'ambulances', label: 'Ambulances', Icon: Ambulance },
    { tab: 'drivers', label: 'Drivers', Icon: Users },
    { tab: 'dispatches', label: 'Response history', Icon: ClipboardList },
    { tab: 'finance', label: 'Finances', Icon: Wallet },
    { tab: 'payroll', label: 'Driver payroll', Icon: Wallet },
    { tab: 'profile', label: 'Service profile', Icon: Building2 },
  ],
  driver: [
    { tab: 'console', label: 'My dashboard', Icon: LayoutDashboard },
    { tab: 'history', label: 'Trip history', Icon: History },
    { tab: 'profile', label: 'My profile', Icon: Users },
    { tab: 'salary', label: 'My salary', Icon: Wallet },
  ],
  admin: [
    { tab: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { tab: 'providers', label: 'Providers', Icon: Building2 },
    { tab: 'drivers', label: 'Drivers', Icon: Users },
    { tab: 'fleet', label: 'Ambulances', Icon: Ambulance },
    { tab: 'requests', label: 'Emergency requests', Icon: Activity },
    { tab: 'finance', label: 'Finance & payments', Icon: CreditCard },
    { tab: 'pricing', label: 'Fare settings', Icon: Wallet },
    { tab: 'audit', label: 'Admin activity', Icon: FileText },
  ],
};

export default function WorkspaceShell({
  role,
  user,
  activeTab,
  onLogout,
  children,
}) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const tabs = navigation[role] || [];
  const roleLabel =
    {
      reporter: 'Emergency help',
      provider: 'Ambulance provider',
      driver: 'Driver',
      admin: 'Administration',
    }[role] || 'Workspace';
  const routeFor = (tab) =>
    role === 'reporter'
      ? tab === 'history'
        ? '/reporter/history'
        : '/reporter'
      : `/${role}${tab === tabs[0]?.tab ? '' : `?tab=${tab}`}`;

  useEffect(() => {
    setMenuOpen(false);
  }, [activeTab]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', close);
    document.body.classList.add('drawer-open');
    return () => {
      document.removeEventListener('keydown', close);
      document.body.classList.remove('drawer-open');
    };
  }, [menuOpen]);

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    setLogoutError('');
    try {
      if (role === 'driver') {
        try {
          await api('/drivers/me/availability', {
            method: 'PATCH',
            body: { availability: 'offline' },
          });
        } catch {
          /* Active trips must remain controlled by the backend. */
        }
      }
      await api('/auth/logout', { method: 'POST' });
      onLogout?.();
      navigate('/', { replace: true });
    } catch (error) {
      setLogoutError(error.message);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="app-shell rr-workbench min-h-dvh">
      <div
        className={menuOpen ? 'drawer-backdrop open' : 'drawer-backdrop'}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />
      <aside
        className={menuOpen ? 'sidebar open' : 'sidebar'}
        id={`${role}-navigation`}
        aria-label={`${roleLabel} navigation`}
      >
        <div className="sidebar-top">
          <Brand />
          <button
            type="button"
            className="icon-button drawer-close"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <p className="nav-label">{roleLabel}</p>
        <nav aria-label="Main sections">
          {tabs.map(({ tab, label, Icon }) => (
            <Link
              key={tab}
              className={activeTab === tab ? 'active' : ''}
              aria-current={activeTab === tab ? 'page' : undefined}
              to={routeFor(tab)}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={19} aria-hidden="true" />
              {label}
            </Link>
          ))}
          <Link to="/" onClick={() => setMenuOpen(false)}>
            <ArrowLeft size={18} />
            Back to website
          </Link>
        </nav>

        <div className="user-block">
          <span
            className="avatar !bg-[#E4F3EA] !text-[#0A7561]"
            aria-hidden="true"
          >
            {user?.name?.charAt(0)?.toUpperCase() || '?'}
          </span>
          <div>
            <strong>{user?.name || 'Account'}</strong>
            <small>{roleLabel}</small>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={logout}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="workspace-header">
          <button
            type="button"
            className="icon-button mobile-menu"
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            aria-controls={`${role}-navigation`}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Menu size={22} />
          </button>
          <span className="crumb !text-sm">
            RapidRescue<span className="slash">/</span>
            <b className="!text-[#2B5449]">{roleLabel}</b>
          </span>
          <a
            href="tel:999"
            className="!ml-auto !inline-flex !min-h-10 !items-center !gap-2 !rounded-xl !border !border-[#F3D5D5] !bg-white !px-3 !py-2 !font-bold !text-[#B92D39] hover:!bg-red-50 sm:!px-4"
          >
            <PhoneCall size={16} />
            <span>Call 999</span>
          </a>
        </header>
        <main className="main" id="main-content">
          {logoutError && (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700"
            >
              {logoutError}
            </p>
          )}
          {children}
        </main>
        <footer>
          RapidRescue <span>Ambulance response platform · Bangladesh</span>
        </footer>
      </div>
    </div>
  );
}
