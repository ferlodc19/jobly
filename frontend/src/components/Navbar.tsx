import { useEffect, useState, type MouseEvent } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Bookmark, Bell, BriefcaseBusiness, CircleHelp, CircleUser, LogOut, MessageSquareText, ShieldCheck, UserRound } from 'lucide-react';
import { Logo } from './Logo';
import { useSavedJobs } from '../context/useSavedJobs';
import { useAuth } from '../context/useAuth';
import { alertsApi, type JobNotificationDto } from '../services/alertsApi';
import { ApiError } from '../services/apiClient';
import { getMyCompany } from '../services/companiesApi';

export function Navbar() {
  const location = useLocation();
  const { savedIds } = useSavedJobs();
  const { account, logout } = useAuth();
  const [logoutError, setLogoutError] = useState('');
  const [notifications, setNotifications] = useState<JobNotificationDto[]>([]);
  const [notificationError, setNotificationError] = useState('');
  const [companyAccountId, setCompanyAccountId] = useState<string | null>(null);

  useEffect(() => {
    const accountId = account?.id;
    if (!accountId) return;
    let active = true;
    void getMyCompany()
      .then(() => { if (active) setCompanyAccountId(accountId); })
      .catch((error: unknown) => {
        if (active && error instanceof ApiError && error.status === 404) setCompanyAccountId(null);
      });
    return () => { active = false; };
  }, [account?.id, location.pathname]);

  useEffect(() => {
    document.querySelectorAll('header details[open]').forEach((menu) => {
      menu.removeAttribute('open');
    });
  }, [location.pathname, location.search, location.hash]);

  async function refreshNotifications() {
    if (!account) return;
    try {
      const result = await alertsApi.notifications();
      setNotifications(result.items);
      setNotificationError('');
    } catch (error) {
      setNotificationError(error instanceof Error ? error.message : 'No se pudieron cargar las notificaciones.');
    }
  }

  useEffect(() => {
    if (!account) return;
    let active = true;
    alertsApi.notifications().then((result) => {
      if (!active) return;
      setNotifications(result.items);
      setNotificationError('');
    }).catch((error: unknown) => {
      if (!active) return;
      setNotificationError(error instanceof Error ? error.message : 'No se pudieron cargar las notificaciones.');
    });
    return () => { active = false; };
  }, [account]);

  async function markNotificationRead(notification: JobNotificationDto) {
    if (notification.read) return;
    try {
      await alertsApi.markRead(notification.id);
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, read: true } : item));
    } catch (error) {
      setNotificationError(error instanceof Error ? error.message : 'No se pudo marcar como leída.');
    }
  }

  async function markAllNotificationsRead() {
    try {
      await alertsApi.markAllRead();
      setNotifications((current) => current.map((item) => ({ ...item, read: true })));
    } catch (error) {
      setNotificationError(error instanceof Error ? error.message : 'No se pudieron marcar como leídas.');
    }
  }

  async function handleLogout() {
    setLogoutError('');
    try {
      await logout();
      setNotifications([]);
    } catch {
      setLogoutError('No se pudo cerrar la sesión. Intenta de nuevo.');
    }
  }

  function closeAccountMenu(event: MouseEvent<HTMLAnchorElement>) {
    event.currentTarget.closest('details')?.removeAttribute('open');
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
          className="hidden md:flex items-center h-full gap-4 lg:gap-8 xl:gap-12 justify-self-center"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative h-full inline-flex items-center text-sm lg:text-base font-semibold transition-colors ${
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

          <details className="relative" onToggle={(event) => { if (event.currentTarget.open) void refreshNotifications(); }}>
            <summary aria-label={`Notificaciones (${notifications.filter((item) => !item.read).length} sin leer)`} title="Notificaciones" className="relative w-11 h-11 inline-flex cursor-pointer list-none items-center justify-center rounded-sm text-ink transition-colors hover:bg-field [&::-webkit-details-marker]:hidden">
              <Bell size={20} strokeWidth={1.8} aria-hidden="true" />
              {notifications.some((item) => !item.read) && <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full border border-white bg-green-700 px-1 text-[9px] font-bold text-white">{notifications.filter((item) => !item.read).length > 9 ? '9+' : notifications.filter((item) => !item.read).length}</span>}
            </summary>
            <div className="fixed left-3 right-3 top-28 z-40 mx-auto max-h-[calc(100dvh-8rem)] w-auto max-w-md overflow-y-auto rounded-xl border border-line bg-white p-4 shadow-card md:absolute md:left-auto md:right-0 md:top-12 md:mx-0 md:max-h-[calc(100vh-6rem)] md:w-[min(22rem,calc(100vw-2rem))] md:max-w-none">
              <div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-ink">Notificaciones</h2>{notifications.some((item) => !item.read) && <button type="button" onClick={() => { void markAllNotificationsRead(); }} className="text-xs font-semibold text-green-700 hover:underline">Marcar todas leídas</button>}</div>
              {notificationError && <p className="mt-2 text-xs text-red-700" role="alert">{notificationError}</p>}
              {!account ? <p className="mt-3 text-sm text-ink-2">Inicia sesión para consultar tus notificaciones.</p> : notifications.length === 0 ? <p className="mt-3 text-sm text-ink-2">No tienes notificaciones nuevas.</p> : <ul className="mt-3 max-h-80 space-y-1 overflow-y-auto">{notifications.map((item) => <li key={item.id}><Link to={item.link ?? '/alertas'} onClick={() => { void markNotificationRead(item); }} className={`block rounded-lg p-3 transition-colors hover:bg-field ${item.read ? '' : 'bg-mint-50'}`}><span className="block text-sm font-semibold text-ink">{item.title}</span><span className="mt-1 block text-xs leading-5 text-ink-2">{item.message}</span><time className="mt-1 block text-[11px] text-ink-3">{new Date(item.createdAt).toLocaleString('es-MX')}</time></Link></li>)}</ul>}
              <Link to={account ? '/alertas' : '/acceso?returnUrl=%2Falertas'} className="mt-3 flex min-h-10 items-center justify-center rounded-lg border border-line text-sm font-semibold text-green-700 hover:bg-field">Administrar alertas</Link>
            </div>
          </details>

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
                <div className="px-1 pb-3">
                  <p className="truncate text-sm font-semibold text-ink">{account.name}</p>
                  <p className="mt-1 truncate text-xs text-ink-2">{account.email}</p>
                </div>
                <div className="border-t border-line pt-2">
                  <nav aria-label="Opciones de cuenta" className="space-y-1">
                    <Link to="/perfil" onClick={closeAccountMenu} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink transition-colors hover:bg-field hover:text-green-700">
                      <UserRound className="h-4 w-4 text-ink-3" aria-hidden="true" /> Mi perfil
                    </Link>
                    {companyAccountId === account.id && <Link to="/empresa/panel" onClick={closeAccountMenu} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink transition-colors hover:bg-field hover:text-green-700">
                      <BriefcaseBusiness className="h-4 w-4 text-ink-3" aria-hidden="true" /> Mi empresa
                    </Link>}
                    <Link to="/mis-resenas" onClick={closeAccountMenu} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink transition-colors hover:bg-field hover:text-green-700">
                      <MessageSquareText className="h-4 w-4 text-ink-3" aria-hidden="true" /> Mis reseñas
                    </Link>
                    {(account.role === 'moderator' || account.role === 'admin') && <Link to="/moderacion" onClick={closeAccountMenu} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink transition-colors hover:bg-field hover:text-green-700">
                      <ShieldCheck className="h-4 w-4 text-ink-3" aria-hidden="true" /> Moderación
                    </Link>}
                  </nav>
                  <div className="my-2 border-t border-line" />
                  <nav aria-label="Ayuda y privacidad" className="space-y-1">
                    <Link to="/ayuda" onClick={closeAccountMenu} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink transition-colors hover:bg-field hover:text-green-700">
                      <CircleHelp className="h-4 w-4 text-ink-3" aria-hidden="true" /> Ayuda
                    </Link>
                    <Link to="/privacidad" onClick={closeAccountMenu} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-ink transition-colors hover:bg-field hover:text-green-700">
                      <ShieldCheck className="h-4 w-4 text-ink-3" aria-hidden="true" /> Aviso de privacidad
                    </Link>
                  </nav>
                </div>
                {logoutError && <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">{logoutError}</p>}
                <button
                  type="button"
                  onClick={() => { void handleLogout(); }}
                  className="mt-3 inline-flex min-h-10 w-full items-center gap-3 rounded-lg border border-line px-3 text-sm font-semibold text-ink transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Cerrar sesión
                </button>
              </div>
            </details>
          ) : (
            <Link
              to="/acceso"
              className="h-9 px-3 inline-flex items-center justify-center whitespace-nowrap rounded-lg text-[15px] font-semibold text-ink transition-colors hover:bg-field hover:text-green-700"
            >
              Iniciar sesión
            </Link>
          )}
        </div>
      </div>

      {/* Navegación secundaria visible en móvil */}
      <nav
        aria-label="Navegación móvil"
        className="flex w-full md:hidden items-center justify-center gap-3 sm:gap-5 overflow-x-hidden border-t border-line h-12 px-2 sm:px-4 bg-white"
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `relative h-full shrink-0 inline-flex items-center text-[12px] sm:text-sm font-semibold ${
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
