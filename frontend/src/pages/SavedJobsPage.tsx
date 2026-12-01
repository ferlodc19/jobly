import { useEffect, useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bookmark, BriefcaseBusiness, ClipboardList, MapPin, Trash2 } from 'lucide-react';
import { CompanyAvatar } from '../components/CompanyAvatar';
import { useApplications } from '../context/useApplications';
import { useSavedJobs } from '../context/useSavedJobs';
import { useAuth } from '../context/useAuth';
import type { ApplicationStatus } from '../types/jobly';
import { formatSalaryRangeMXN } from '../services/formatters';
import { alertsApi, type JobAlertDto } from '../services/alertsApi';

function formatModality(modality: string) {
  if (modality === 'hibrido') return 'Híbrido';
  if (modality === 'remoto') return 'Remoto';
  return 'Presencial';
}

function formatApplicationDate(date: string) {
  return new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(new Date(date));
}

const APPLICATION_STATUS: Record<ApplicationStatus, string> = {
  sent: 'Enviada',
  in_review: 'En revisión',
  shortlisted: 'Preseleccionada',
  interview: 'Entrevista',
  offer: 'Oferta',
  hired: 'Contratada',
  rejected: 'No seleccionada',
  cancelled: 'Cancelada',
};

export function SavedJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = requestedTab === 'postulaciones' ? 'applications' : requestedTab === 'alertas' ? 'alerts' : 'saved';
  const [alerts, setAlerts] = useState<JobAlertDto[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState('');
  const [removingAlertId, setRemovingAlertId] = useState('');
  const { savedJobs, loading: savedLoading, error: savedError, clearError: clearSavedError, toggleSaveJob } = useSavedJobs();
  const { account } = useAuth();
  const {
    applications,
    loading: applicationsLoading,
    error: applicationsError,
    clearError: clearApplicationsError,
    refreshApplications,
  } = useApplications();

  useEffect(() => {
    if (activeTab !== 'alerts' || !account) return;
    let active = true;
    void alertsApi.list().then((items) => { if (active) { setAlerts(items); setAlertsError(''); } })
      .catch((error: unknown) => { if (active) setAlertsError(error instanceof Error ? error.message : 'No se pudieron cargar las alertas.'); })
      .finally(() => { if (active) setAlertsLoading(false); });
    return () => { active = false; };
  }, [activeTab, account]);

  function selectTab(tab: 'guardados' | 'postulaciones' | 'alertas') {
    setSearchParams(tab === 'guardados' ? {} : { tab });
  }

  async function removeAlert(id: string) {
    setRemovingAlertId(id);
    setAlertsError('');
    try {
      await alertsApi.remove(id);
      setAlerts((current) => current.filter((alert) => alert.id !== id));
    } catch (error) {
      setAlertsError(error instanceof Error ? error.message : 'No se pudo eliminar la alerta.');
    } finally { setRemovingAlertId(''); }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const currentIndex = tabs.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex: number;

    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else return;

    event.preventDefault();
    tabs[nextIndex]?.focus();
    tabs[nextIndex]?.click();
  }

  return (
    <main className="min-h-[calc(100vh-7rem)] bg-field px-4 py-7 sm:px-6">
      <div className="mx-auto w-full max-w-[850px]">
        <header className="mb-5">
          <h1 className="text-[24px] font-bold tracking-[-0.02em] text-ink">
            {activeTab === 'saved' ? 'Tu lista' : activeTab === 'applications' ? 'Mis postulaciones' : 'Alertas de empleo'}
          </h1>
          <p className="mt-1 text-[16px] text-ink-2">
            {activeTab === 'saved' ? 'Las vacantes que marcaste para revisar después.' : activeTab === 'applications' ? 'Consulta las vacantes en las que registraste interés.' : 'Administra tus búsquedas guardadas y los avisos instantáneos.'}
          </p>
        </header>

        <div role="tablist" aria-label="Actividad de empleo" onKeyDown={handleTabKeyDown} className="mb-5 flex border-b border-line">
          <button
            type="button"
            role="tab"
            id="saved-tab"
            aria-selected={activeTab === 'saved'}
            tabIndex={activeTab === 'saved' ? 0 : -1}
            aria-controls="saved-panel"
            onClick={() => selectTab('guardados')}
            className={`min-h-11 border-b-2 px-4 text-sm font-semibold transition-colors ${activeTab === 'saved' ? 'border-green-700 text-green-700' : 'border-transparent text-ink-2 hover:text-ink'}`}
          >
            Guardados
          </button>
          <button
            type="button"
            role="tab"
            id="applications-tab"
            aria-selected={activeTab === 'applications'}
            tabIndex={activeTab === 'applications' ? 0 : -1}
            aria-controls="applications-panel"
            onClick={() => selectTab('postulaciones')}
            className={`min-h-11 border-b-2 px-4 text-sm font-semibold transition-colors ${activeTab === 'applications' ? 'border-green-700 text-green-700' : 'border-transparent text-ink-2 hover:text-ink'}`}
          >
            Postulaciones
          </button>
          <button
            type="button"
            role="tab"
            id="alerts-tab"
            aria-selected={activeTab === 'alerts'}
            tabIndex={activeTab === 'alerts' ? 0 : -1}
            aria-controls="alerts-panel"
            onClick={() => selectTab('alertas')}
            className={`min-h-11 border-b-2 px-4 text-sm font-semibold transition-colors ${activeTab === 'alerts' ? 'border-green-700 text-green-700' : 'border-transparent text-ink-2 hover:text-ink'}`}
          >
            Alertas
          </button>
        </div>

        {activeTab === 'saved' ? (
          <section id="saved-panel" role="tabpanel" aria-labelledby="saved-tab">
            {savedError && (
              <p className="mb-4 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm text-red-700" role="alert">
                {savedError}{' '}
                {savedError.includes('Inicia sesi') || savedError.includes('sesi') ? (
                  <Link to="/acceso" className="font-semibold underline">Iniciar sesión</Link>
                ) : (
                  <button type="button" onClick={clearSavedError} className="font-semibold underline">Cerrar</button>
                )}
              </p>
            )}
            {savedLoading ? (
              <div className="rounded-xl border border-line bg-white p-8 text-center text-sm text-ink-2" role="status">Cargando tus empleos guardados…</div>
            ) : !account ? (
              <div className="rounded-xl border border-line bg-white p-8 text-center shadow-xs sm:p-10">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint-50 text-green-700"><Bookmark className="h-6 w-6" aria-hidden="true" /></div>
                <h2 className="mt-4 text-[20px] font-bold text-ink">Inicia sesión para ver tus guardados</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-2">Tus vacantes guardadas se conservarán en tu cuenta para que puedas consultarlas desde cualquier dispositivo.</p>
                <Link to="/acceso" className="mt-6 inline-flex h-[44px] items-center gap-2 rounded-lg bg-black px-6 text-[14px] font-semibold text-white transition-colors hover:bg-ink"><span>Iniciar sesión</span><ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              </div>
            ) : savedJobs.length === 0 ? (
              <div className="rounded-xl border border-line bg-white p-8 text-center shadow-xs sm:p-10">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint-50 text-green-700">
                  <Bookmark className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-[20px] font-bold text-ink">Tu lista de guardados está vacía</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-2">Cuando encuentres una oferta interesante, guárdala para revisarla aquí después.</p>
                <Link to="/empleos" className="mt-6 inline-flex h-[44px] items-center gap-2 rounded-lg bg-black px-6 text-[14px] font-semibold text-white transition-colors hover:bg-ink">
                  <span>Buscar vacantes</span><ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {savedJobs.map((job) => (
                  <article key={job.id} className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-7">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <CompanyAvatar companyId={job.companyId} name={job.companyName} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div>
                            <p className="text-[15px] font-medium text-ink-2">{job.companyName}{job.companyRating ? ` · ${job.companyRating.toFixed(1)} ★` : ''}</p>
                            <h2 className="mt-1 text-[18px] font-bold leading-6 text-ink">{job.title}</h2>
                          </div>
                          <button type="button" onClick={() => void toggleSaveJob(job.id)} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full border border-line-strong px-4 text-[14px] font-semibold text-ink-2 transition-colors hover:bg-field hover:text-red-700" aria-label={`Quitar ${job.title} de guardados`}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" /><span>Quitar</span>
                          </button>
                        </div>
                        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-ink-2">
                          <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden="true" />{job.location} · {formatModality(job.modality)}</span>
                          <span className="inline-flex items-center gap-1.5"><BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />{job.postedShortLabel}</span>
                        </div>
                        <p className="mt-4 text-[15px] font-semibold text-ink">{formatSalaryRangeMXN(job.salaryMin, job.salaryMax)} <span className="font-normal text-ink-2">/ mes</span></p>
                        <div className="mt-5 border-t border-line pt-4">
                          <Link to={`/empleos?id=${job.id}`} className="inline-flex min-h-7 items-center gap-2 text-[15px] font-semibold text-green-700 hover:underline">Ver vacante <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === 'applications' ? (
          <section id="applications-panel" role="tabpanel" aria-labelledby="applications-tab">
            {applicationsError && (
              <p className="mb-4 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm text-red-700" role="alert">
                {applicationsError}{' '}
                <button type="button" onClick={() => { clearApplicationsError(); void refreshApplications(); }} className="font-semibold underline">Reintentar</button>
              </p>
            )}
            {applicationsLoading ? (
              <div className="rounded-xl border border-line bg-white p-8 text-center text-sm text-ink-2" role="status">Cargando tus postulaciones&#8230;</div>
            ) : !account ? (
              <div className="rounded-xl border border-line bg-white p-8 text-center shadow-xs sm:p-10">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint-50 text-green-700"><ClipboardList className="h-6 w-6" aria-hidden="true" /></div>
                <h2 className="mt-4 text-[20px] font-bold text-ink">Inicia sesi&#243;n para consultar tus postulaciones</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-2">Las postulaciones que env&#237;es a vacantes de Jobly quedar&#225;n asociadas a tu cuenta.</p>
                <Link to="/acceso" className="mt-6 inline-flex h-[44px] items-center gap-2 rounded-lg bg-black px-6 text-[14px] font-semibold text-white transition-colors hover:bg-ink"><span>Iniciar sesi&#243;n</span><ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              </div>
            ) : applications.length === 0 ? (
              <div className="rounded-xl border border-line bg-white p-8 text-center shadow-xs sm:p-10">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint-50 text-green-700"><ClipboardList className="h-6 w-6" aria-hidden="true" /></div>
                <h2 className="mt-4 text-[20px] font-bold text-ink">Todav&#237;a no tienes postulaciones</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-2">Cuando env&#237;es una postulaci&#243;n a una vacante de Jobly, aparecer&#225; aqu&#237;.</p>
                <Link to="/empleos" className="mt-6 inline-flex h-[44px] items-center gap-2 rounded-lg bg-black px-6 text-[14px] font-semibold text-white transition-colors hover:bg-ink">Explorar empleos <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              </div>
            ) : (
              <div className="space-y-4">
                {applications.map((application) => {
                  const job = application.job;
                  return (
                    <article key={application.id} className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-7">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        <CompanyAvatar companyId={job.companyId} name={job.companyName} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-[15px] font-medium text-ink-2">{job.companyName}</p>
                              <h2 className="mt-1 text-[18px] font-bold leading-6 text-ink">{job.title}</h2>
                            </div>
                            <span className="rounded-full bg-mint-50 px-3 py-1.5 text-xs font-semibold text-green-700">{APPLICATION_STATUS[application.status]}</span>
                          </div>
                          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-ink-2">
                            <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden="true" />{job.location} &middot; {formatModality(job.modality)}</span>
                            <span>Enviada el {formatApplicationDate(application.createdAt)}</span>
                          </div>
                          <p className="mt-4 text-xs text-ink-3">Postulaci&#243;n enviada a trav&#233;s de Jobly.</p>
                          <div className="mt-5 border-t border-line pt-4">
                            <Link to={`/empleos?id=${job.id}`} className="inline-flex min-h-7 items-center gap-2 text-[15px] font-semibold text-green-700 hover:underline">Ver vacante <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <section id="alerts-panel" role="tabpanel" aria-labelledby="alerts-tab">
            {alertsError && <p className="mb-4 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm text-red-700" role="alert">{alertsError}</p>}
            {!account ? <div className="rounded-xl border border-line bg-white p-8 text-center"><h2 className="text-xl font-bold text-ink">Inicia sesión para ver tus alertas</h2><Link to="/acceso?returnUrl=%2Fguardados%3Ftab%3Dalertas" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-black px-5 text-sm font-semibold text-white">Ir a acceso</Link></div>
              : alertsLoading ? <div className="rounded-xl border border-line bg-white p-8 text-center text-sm text-ink-2" role="status">Cargando alertas…</div>
                : alerts.length === 0 ? <div className="rounded-xl border border-line bg-white p-8 text-center"><h2 className="text-lg font-bold text-ink">Aún no tienes alertas</h2><p className="mt-2 text-sm text-ink-2">Crea una desde Empleos y recibirás avisos cuando aparezca una vacante compatible.</p><Link to="/empleos" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-black px-5 text-sm font-semibold text-white">Buscar empleos</Link></div>
                  : <div className="space-y-3">{alerts.map((alert) => <article key={alert.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-5"><div><h2 className="font-semibold text-ink">{alert.query || 'Cualquier puesto'}{alert.location ? ` · ${alert.location}` : ''}</h2><p className="mt-1 text-sm text-ink-2">{alert.modality ?? 'Cualquier modalidad'} · Instantánea</p></div><button type="button" disabled={removingAlertId === alert.id} onClick={() => { void removeAlert(alert.id); }} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:border-red-200 hover:text-red-700 disabled:opacity-60"><Trash2 className="h-4 w-4" />Eliminar</button></article>)}</div>}
            <Link to="/alertas" className="mt-5 inline-flex min-h-10 items-center font-semibold text-green-700 hover:underline">Crear alerta de empleo <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </section>
        )}
      </div>
    </main>
  );
}
