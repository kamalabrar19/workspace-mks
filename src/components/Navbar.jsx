import { LayoutGrid, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar } from './Avatar.jsx';

export function Navbar({ onNavigate, currentPath, transparent = false }) {
  const { user, logout } = useAuth();

  return (
    <>
    <header
      className={`h-14 shrink-0 border-b px-4 sm:px-6 flex items-center justify-between gap-4 ${
        transparent
          ? 'border-white/15 bg-black/20 backdrop-blur-md text-white'
          : 'border-slate-800 bg-slate-900 text-slate-100'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 font-bold tracking-tight text-white hover:opacity-90 transition cursor-pointer"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500 text-white shadow-sm">
            <img className="mks-brand" src="/mks-logo.png" alt=""/>
          </span>
          <span className="text-base sm:text-lg">MKS Workspace</span>
        </button>

        <nav className="hidden sm:flex items-center gap-1 ml-2">
          
          {user?.username === 'xangabe' && user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('/admin/users')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                currentPath === '/admin/users'
                  ? 'bg-white/15 text-white'
                  : 'text-slate-200/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Kelola Tim
            </button>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-3">
        {user?.username === 'xangabe' && user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => onNavigate('/admin/users')}
            className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Kelola Tim"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Tim
          </button>
        )}

        <div className="flex items-center gap-2.5 rounded-full bg-white/10 py-1 pl-1.5 pr-3">
          <Avatar user={user} size="sm" />
          <div className="hidden md:flex flex-col leading-tight">
            <span className="text-xs font-semibold text-white">{user?.displayName}</span>
            <span className="text-[10px] uppercase tracking-wider text-slate-300">
              {user?.username === 'xangabe' && user?.role === 'admin' ? 'Admin' : 'Member'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          title="Keluar"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-200 hover:bg-white/15 hover:text-white transition cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </header>
    <nav className="workspace-tabs" aria-label="Menu workspace">{[['/home', 'Home'], ['/boards', 'Workingtree Areas'], ...(user.canAccessCompanyMgmt ? [['/company', 'Company Management']] : []), ['/reports','Daily Report'], ['/attendance','Absensi'], ['/calendar','Kalender'], ['/invoice','Invoice'], ['/letter','Kop Surat'], ['/mou','MoU']].filter(([path])=>path!=='/attendance'||['owner','xangabe','lita','ipeh','christina'].includes(user.username)).map(([path,label]) => <button key={path} aria-current={(currentPath===path || path==='/boards' && currentPath.startsWith('/boards/'))?'page':undefined} onClick={()=>onNavigate(path)}>{label}</button>)}</nav></>
  );
}
