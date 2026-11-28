import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FileText, PlusCircle, QrCode, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = (active: boolean) =>
    `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
      active
        ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
        : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
    }`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black text-base shadow-lg shadow-amber-500/20">
                MF
              </div>
              <div>
                <span className="font-bold text-base tracking-tight text-white">MPO Forms</span>
                <span className="hidden sm:inline-block ml-2 text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-amber-400 font-semibold">
                  Admin
                </span>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-1.5">
              <Link to="/" className={navLinkClass(location.pathname === '/')}>
                <FileText className="w-4 h-4" />
                Formularios
              </Link>
              <Link to="/admin/nuevo" className={navLinkClass(location.pathname === '/admin/nuevo')}>
                <PlusCircle className="w-4 h-4" />
                Nuevo Formulario
              </Link>
              <Link to="/admin/escaner" className={navLinkClass(location.pathname.startsWith('/admin/escaner') || location.pathname.startsWith('/validar'))}>
                <QrCode className="w-4 h-4" />
                Validar QR
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-xs font-semibold text-slate-200">{user.nombre || user.email}</span>
                <span className="text-[11px] text-slate-400 uppercase">{user.roles?.[0] || user.rol || 'Staff'}</span>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>

        <nav className="md:hidden flex items-center gap-1 px-4 pb-3 overflow-x-auto">
          <Link to="/" className={navLinkClass(location.pathname === '/')}>
            <FileText className="w-4 h-4" />
            Formularios
          </Link>
          <Link to="/admin/nuevo" className={navLinkClass(location.pathname === '/admin/nuevo')}>
            <PlusCircle className="w-4 h-4" />
            Crear
          </Link>
          <Link to="/admin/escaner" className={navLinkClass(location.pathname.startsWith('/admin/escaner'))}>
            <QrCode className="w-4 h-4" />
            Escanear QR
          </Link>
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
