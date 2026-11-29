import type { KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bookmark, BriefcaseBusiness, ClipboardList, MapPin, Trash2 } from 'lucide-react';
import { CompanyAvatar } from '../components/CompanyAvatar';
import { MOCK_JOBS } from '../data/mockJobs';
import { useApplications } from '../context/useApplications';
import { useSavedJobs } from '../context/useSavedJobs';
import type { ApplicationStatus } from '../types/jobly';

function formatCurrencyMXN(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatModality(modality: string) {
  if (modality === 'hibrido') return 'Híbrido';
  if (modality === 'remoto') return 'Remoto';
  return 'Presencial';
}

function formatApplicationDate(date: string) {
  return new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(new Date(date));
}

const APPLICATION_STATUS: Record<ApplicationStatus, string> = {
  sent: 'Registrada en esta demo',
  viewed: 'Vista (dato de muestra)',
  in_process: 'En proceso (dato de muestra)',
  closed: 'Cerrada (dato de muestra)',
};

export function SavedJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'postulaciones' ? 'applications' : 'saved';
  const { savedIds, toggleSaveJob } = useSavedJobs();
  const { applications } = useApplications();
  const savedJobs = MOCK_JOBS.filter((job) => savedIds.includes(job.id));
  const submittedJobs = applications
    .map((application) => ({ application, job: MOCK_JOBS.find((job) => job.id === application.jobId) }))
    .filter((entry): entry is typeof entry & { job: (typeof MOCK_JOBS)[number] } => Boolean(entry.job))
    .sort((first, second) => Date.parse(second.application.createdAt) - Date.parse(first.application.createdAt));

  function selectTab(tab: 'guardados' | 'postulaciones') {
    setSearchParams(tab === 'guardados' ? {} : { tab });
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
            {activeTab === 'saved' ? 'Tu lista' : 'Mis postulaciones'}
          </h1>
          <p className="mt-1 text-[16px] text-ink-2">
            {activeTab === 'saved'
              ? 'Las vacantes que marcaste para revisar después.'
              : 'Consulta las vacantes en las que registraste interés.'}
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
        </div>

        {activeTab === 'saved' ? (
          <section id="saved-panel" role="tabpanel" aria-labelledby="saved-tab">
            {savedJobs.length === 0 ? (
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
                          <button type="button" onClick={() => toggleSaveJob(job.id)} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full border border-line-strong px-4 text-[14px] font-semibold text-ink-2 transition-colors hover:bg-field hover:text-red-700" aria-label={`Quitar ${job.title} de guardados`}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" /><span>Quitar</span>
                          </button>
                        </div>
                        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-ink-2">
                          <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden="true" />{job.location} · {formatModality(job.modality)}</span>
                          <span className="inline-flex items-center gap-1.5"><BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />{job.postedShortLabel}</span>
                        </div>
                        <p className="mt-4 text-[15px] font-semibold text-ink">{formatCurrencyMXN(job.salaryMin)} – {formatCurrencyMXN(job.salaryMax)} <span className="font-normal text-ink-2">/ mes</span></p>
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
        ) : (
          <section id="applications-panel" role="tabpanel" aria-labelledby="applications-tab">
            <p className="mb-4 rounded-lg border border-line bg-white px-4 py-3 text-xs leading-5 text-ink-2">
              Las postulaciones de esta versión son demostrativas: quedan guardadas solo en este navegador y no se envían a las empresas.
            </p>
            {submittedJobs.length === 0 ? (
              <div className="rounded-xl border border-line bg-white p-8 text-center shadow-xs sm:p-10">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint-50 text-green-700"><ClipboardList className="h-6 w-6" aria-hidden="true" /></div>
                <h2 className="mt-4 text-[20px] font-bold text-ink">Todavía no tienes postulaciones</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-2">Cuando selecciones postularte a una vacante de muestra, aparecerá aquí.</p>
                <Link to="/empleos" className="mt-6 inline-flex h-[44px] items-center gap-2 rounded-lg bg-black px-6 text-[14px] font-semibold text-white transition-colors hover:bg-ink">Explorar empleos <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              </div>
            ) : (
              <div className="space-y-4">
                {submittedJobs.map(({ application, job }) => (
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
                          <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden="true" />{job.location} · {formatModality(job.modality)}</span>
                          <span>Registrada el {formatApplicationDate(application.createdAt)}</span>
                        </div>
                        <p className="mt-4 text-xs text-ink-3">Postulación de demostración · {application.channel === 'quick' ? 'Flujo rápido' : 'Enlace externo'}</p>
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
        )}
      </div>
    </main>
  );
}
