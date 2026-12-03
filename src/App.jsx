import { ThemeProvider } from './context/ThemeContext.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { CompanyPage } from './pages/CompanyPage.jsx';
import { Attendance } from './pages/Attendance.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { WorkspaceTools } from './pages/WorkspaceTools.jsx';
import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { BoardsPage } from './pages/BoardsPage.jsx';
import { BoardDetailPage } from './pages/BoardDetailPage.jsx';
import { AdminUsersPage } from './pages/AdminUsersPage.jsx';

function RouterView() {
  const { user, loading } = useAuth();
  const [path, setPath] = useState(() => window.location.pathname || '/');

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
      setPath(nextPath);
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-sm text-slate-400">
        Memuat MKS Workspace...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (path === '/' || path === '/home') return <HomePage onNavigate={navigate} />;
  if (path === '/company') return <CompanyPage onNavigate={navigate} />;
  if (path === '/attendance') return <Attendance onNavigate={navigate}/>;
  if (path === '/reports') return <ReportsPage onNavigate={navigate}/>;
  if (path === '/admin/users') {
    return <AdminUsersPage onNavigate={navigate} />;
  }

  if (['/calendar','/invoice','/letter','/mou'].includes(path)) return <WorkspaceTools key={path} path={path} onNavigate={navigate} />;
  const boardMatch = path.match(/^\/boards\/([^/]+)$/);
  if (boardMatch) {
    return <BoardDetailPage key={boardMatch[1]} boardId={boardMatch[1]} onNavigate={navigate} />;
  }

  return <BoardsPage onNavigate={navigate} />;
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider><RouterView /></ThemeProvider>
    </AuthProvider>
  );
}
