import { House, PanelsTopLeft, Building2, BookOpen, CalendarDays, Fingerprint, FileText, Handshake, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar } from './Avatar.jsx';
import { ThemePicker } from './ThemePicker.jsx';

export function Navbar({ onNavigate, currentPath = '' }) {
  const { user, logout } = useAuth();
  const admin = user?.username === 'xangabe' && user?.role === 'admin';
  const links = [
    ['/home', 'Home', House], ['/boards', 'Workingtree', PanelsTopLeft],
    ...(user.canAccessCompanyMgmt ? [['/company', 'Company', Building2]] : []),
    ['/reports', 'Daily Report', BookOpen],
    ...(['owner', 'xangabe', 'lita', 'ipeh', 'christina'].includes(user.username) ? [['/attendance', 'Absensi', Fingerprint]] : []),
    ['/calendar', 'Kalender', CalendarDays], ['/invoice', 'Invoice', FileText], ['/letter', 'Kop Surat', FileText], ['/mou', 'MoU', Handshake],
  ];
  return <>
    <header className="mks-topbar">
      <button className="mks-wordmark" onClick={() => onNavigate('/home')}><span className="mks-logo-frame"><img src="/mks-logo.png" alt="MKS" /></span><span>MKS<span className="mks-wordmark-sub">workspace</span></span></button>
      <span className="mks-topbar-note">A little space. A lot of possibility.</span>
      <div className="mks-topbar-actions">
        <ThemePicker />
        {admin && <button className="mks-icon-button" aria-label="Kelola Tim" title="Kelola Tim" onClick={() => onNavigate('/admin/users')}><ShieldCheck size={19} /></button>}
        <span className="mks-topbar-divider" />
        <div className="mks-profile"><Avatar user={user} size="md" /><div><strong>{user.displayName}</strong><span>{admin ? 'Super admin' : user.username === 'owner' ? 'Owner' : 'Team member'}</span></div></div>
        <button onClick={logout} className="mks-icon-button" aria-label="Keluar" title="Keluar"><LogOut size={18} /></button>
      </div>
    </header>
    <nav className="workspace-tabs" aria-label="Menu workspace">{links.map(([path, label, Icon]) => <button key={path} aria-current={currentPath === path || (path === '/boards' && currentPath.startsWith('/boards/')) ? 'page' : undefined} onClick={() => onNavigate(path)}><Icon size={16} strokeWidth={1.7} /><span>{label}</span></button>)}</nav>
  </>;
}
