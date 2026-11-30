import { Outlet, useLocation } from 'react-router-dom';
import WorkspaceShell from '../../../components/layout/WorkspaceShell';
import UserLocation from '../../location/UserLocation';

export default function ReporterWorkspace({ user, onLogout }) {
  const location = useLocation();
  const activeTab = location.pathname.startsWith('/reporter/history') ? 'history' : 'request';
  return <UserLocation user={user}>
    <WorkspaceShell role="reporter" user={user} onLogout={onLogout} activeTab={activeTab}>
      <Outlet/>
    </WorkspaceShell>
  </UserLocation>;
}
