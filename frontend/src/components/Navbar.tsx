import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Bookmark, Bell, CircleUser } from 'lucide-react';
import { Logo } from './Logo';
import { useSavedJobs } from '../context/useSavedJobs';
import { useAuth } from '../context/useAuth';

export function Navbar() {
  const { savedIds } = useSavedJobs();
  const { account, logout } = useAuth();
  const [logoutError, setLogoutError] = useState('');

  async function handleLogout() {
    setLogoutError('');
    try {
      await logout();
    } catch {
      setLogoutError('No se pudo cerrar la sesión. Intenta de nuevo.');
    }
  }

  const navItems = [
    { to: '/', label: 'Inicio', end: true },
    { to: '/empleos', label: 'Empleos', end: false },
    { to: '/empresas', label: 'Empresas', end: false },
    { to: '/sueldos', label: 'Sueldos', end: false },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-line">
      <div className="max-w-container mx-auto px-4 sm:px-6 lg:px-16 h-16 flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] gap-4">
        {/* Zona izquierda: Logotipo Lupa (34 px) */}
        <Link
          to="/"
          aria-label="Jobly — Ir al inicio"
          className="inline-flex items-center shrink-0 rounded-xs justify-self-start"
        >
          <Logo height={34} />
        </Link>

        {/* Zona central: Navegación principal (desktop) */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center h-full gap-8 lg:gap-12 justify-self-center"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative h-full inline-flex items-center text-[16px] font-semibold transition-colors ${
                  isActive
                    ? 'text-green-700'
                    : 'text-ink hover:text-green-700'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[3px] bg-green-500 rounded-t-full"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Zona derecha: Guardados, notificaciones y cuenta */}
        <div className="flex items-center gap-1 sm:gap-2 justify-self-end">
          <NavLink
            to="/guardados"
            aria-label={`Empleos guardados (${savedIds.length})`}
            title="Empleos guardados"
            className={({ isActive }) =>
              `relative w-11 h-11 inline-flex items-center justify-center rounded-sm transition-colors ${
                isActive
                  ? 'bg-mint-50 text-green-700'
                  : 'text-ink hover:bg-field'
              }`
            }
          >
            <Bookmark size={20} strokeWidth={1.8} aria-hidden="true" />
            {savedIds.length > 0 && (
              <span className="absolute top-1.5 right-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-green-700 px-1 text-[10px] font-bold text-white">
                {savedIds.length}
              </span>
            )}
          </NavLink>

          <Link
            to="/alertas"
            aria-label="Notificaciones y alertas de empleo"
            className="w-11 h-11 inline-flex items-center justify-center text-ink hover:bg-field rounded-sm transition-colors"
          >
            <Bell size={20} strokeWidth={1.8} aria-hidden="true" />
          </Link>

          {account ? (
            <details className="relative">
              <summary
                aria-label={`Cuenta de ${account.name}`}
                title={account.name}
                className="w-11 h-11 inline-flex cursor-pointer list-none items-center justify-center rounded-sm text-ink transition-colors hover:bg-field [&::-webkit-details-marker]:hidden"
              >
                <CircleUser size={22} strokeWidth={1.8} aria-hidden="true" />
              </summary>
              <div className="absolute right-0 top-12 z-40 w-64 rounded-lg border border-line bg-white p-4 shadow-card">
                <p className="truncate text-sm font-semibold text-ink">{account.name}</p>
                <p className="mt-1 truncate text-xs text-ink-2">{account.email}</p>
                {logoutError && <p className="mt-2 text-xs text-red-700" role="alert">{logoutError}</p>}
                <button
                  type="button"
                  onClick={() => { void handleLogout(); }}
                  className="mt-4 min-h-10 w-full rounded-md border border-line px-3 text-sm font-semibold text-ink hover:bg-field"
                >
                  Cerrar sesion
                </button>
              </div>
            </details>
          ) : (
            <Link
              to="/acceso"
              aria-label="Cuenta e inicio de sesion"
              className="w-11 h-11 inline-flex items-center justify-center text-ink hover:bg-field rounded-sm transition-colors"
            >
              <CircleUser size={22} strokeWidth={1.8} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {/* Navegación secundaria visible en móvil */}
      <nav
        aria-label="Navegación móvil"
        className="flex md:hidden items-center justify-around border-t border-line h-12 px-4 bg-white"
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `relative h-full inline-flex items-center text-[15px] font-semibold ${
                isActive ? 'text-green-700' : 'text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span>{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[3px] bg-green-500"
                  />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
