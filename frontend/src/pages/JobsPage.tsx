import { useEffect, useState, useMemo, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Bookmark,
  BookmarkCheck,
  Star,
  Bell,
  Zap,
  CheckCircle2,
  BellRing,
} from 'lucide-react';
import type { JobWithCompanyMeta } from '../types/jobly';
import { ApiError } from '../services/apiClient';
import { getJob, getJobs } from '../services/jobsApi';
import type { WorkModality } from '../types/jobly';
import { formatSalaryRangeMXN } from '../services/formatters';
import { useSavedJobs } from '../context/useSavedJobs';
import { useApplications } from '../context/useApplications';
import { useAuth } from '../context/useAuth';
import { QuickApplyModal } from '../components/QuickApplyModal';
import type { ApplicationInput } from '../services/applicationsApi';
import { cvApi, type CvProfile } from '../services/cvApi';
import { alertsApi } from '../services/alertsApi';

const PAGE_SIZE = 20;

function formatSalaryLine(job: JobWithCompanyMeta): string {
  const range = formatSalaryRangeMXN(job.salaryMin, job.salaryMax);
  if (job.salaryMin === null && job.salaryMax === null) return range;
  const sourceLabel =
    job.salarySource === 'employer'
      ? '(Proporcionado por el empleador)'
      : '(Estimación de Jobly)';
  return `${range} ${sourceLabel}`;
}

function formatModalityLabel(modality: WorkModality): string {
  if (modality === 'hibrido') return 'Híbrido';
  if (modality === 'remoto') return 'Remoto';
  return 'Presencial';
}

export function JobsPage() {
  const [searchParams] = useSearchParams();
  const deepLinkedJobId = searchParams.get('id') ?? '';
  const { savedIds, toggleSaveJob, pendingIds, error: savedError, clearError: clearSavedError } = useSavedJobs();
  const [activeTab, setActiveTab] = useState<'for_you' | 'search'>(() =>
    searchParams.has('q') || searchParams.has('l') || searchParams.has('id') ? 'search' : 'for_you'
  );
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const [locationQuery, setLocationQuery] = useState(() => searchParams.get('l') ?? '');
  const [selectedModality, setSelectedModality] = useState<WorkModality | 'all'>('all');

  const [selectedJobId, setSelectedJobId] = useState<string>(searchParams.get('id') ?? '');
  const [jobs, setJobs] = useState<JobWithCompanyMeta[]>([]);
  const [deepLinkedJob, setDeepLinkedJob] = useState<JobWithCompanyMeta | null>(null);
  const [deepLinkLoading, setDeepLinkLoading] = useState(Boolean(deepLinkedJobId));
  const [deepLinkError, setDeepLinkError] = useState('');
  const [totalJobs, setTotalJobs] = useState(0);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const { applyToJob, hasAppliedToJob, loading: applicationsLoading, error: applicationsError } = useApplications();
  const { account } = useAuth();
  const navigate = useNavigate();
  const [applyingJob, setApplyingJob] = useState<JobWithCompanyMeta | null>(null);
  const [savedCv, setSavedCv] = useState<CvProfile | null>(null);
  const [checkingCv, setCheckingCv] = useState(false);
  const [applicationSubmitting, setApplicationSubmitting] = useState(false);
  const [applicationNotice, setApplicationNotice] = useState('');
  const [applicationNoticeIsError, setApplicationNoticeIsError] = useState(false);
  const [alertCreated, setAlertCreated] = useState(false);
  const [alertFormOpen, setAlertFormOpen] = useState(false);
  const [alertSubmitting, setAlertSubmitting] = useState(false);
  const [alertError, setAlertError] = useState('');
  const [alertNotice, setAlertNotice] = useState('');
  const [showFullDescription, setShowFullDescription] = useState(false);

  const modalityFilter = selectedModality === 'all' ? undefined : selectedModality;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setLoadError('');
      getJobs({
        q: query.trim() || undefined,
        l: locationQuery.trim() || undefined,
        modality: modalityFilter,
        status: 'open',
        page,
        pageSize: PAGE_SIZE,
      })
        .then((result) => {
          if (!active) return;
          setJobs(result.items);
          setTotalJobs(result.total);
        })
        .catch((requestError: unknown) => {
          if (!active) return;
          setLoadError(requestError instanceof ApiError ? requestError.message : 'No se pudieron cargar las vacantes.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, locationQuery, modalityFilter, page, refreshKey]);

  useEffect(() => {
    if (!deepLinkedJobId) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setDeepLinkLoading(true);
      setDeepLinkError('');
      getJob(deepLinkedJobId)
        .then((job) => {
          if (active) setDeepLinkedJob(job);
        })
        .catch((requestError: unknown) => {
          if (!active) return;
          setDeepLinkedJob(null);
          setDeepLinkError(requestError instanceof Error ? requestError.message : 'No se pudo cargar la vacante seleccionada.');
        })
        .finally(() => {
          if (active) setDeepLinkLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [deepLinkedJobId]);

  const activeJob: JobWithCompanyMeta | undefined = useMemo(() => {
    const selectedJob = jobs.find((job) => job.id === selectedJobId);
    if (selectedJob) return selectedJob;
    if (selectedJobId && selectedJobId === deepLinkedJobId) {
      return deepLinkedJob?.id === selectedJobId ? deepLinkedJob : undefined;
    }
    return jobs[0];
  }, [deepLinkedJob, deepLinkedJobId, jobs, selectedJobId]);

  const visibleJobs = useMemo(() => {
    if (deepLinkedJob && !jobs.some((job) => job.id === deepLinkedJob.id)) {
      return [deepLinkedJob, ...jobs];
    }
    return jobs;
  }, [deepLinkedJob, jobs]);

  async function handleApply(job: JobWithCompanyMeta) {
    if (job.applyMethod === 'external' && job.externalUrl) {
      window.open(job.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!account) {
      navigate('/acceso');
      return;
    }
    setApplicationNotice('');
    setApplicationNoticeIsError(false);
    setCheckingCv(true);
    try {
      setSavedCv(await cvApi.get());
      setApplyingJob(job);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CV_NOT_FOUND') {
        setSavedCv(null);
        setApplyingJob(job);
        return;
      }
      setApplicationNotice(error instanceof Error ? error.message : 'No se pudo consultar tu CV. Intenta de nuevo.');
      setApplicationNoticeIsError(true);
    } finally {
      setCheckingCv(false);
    }
  }

  async function handleApplicationSubmit(input: ApplicationInput) {
    if (!applyingJob) return;
    setApplicationSubmitting(true);
    try {
      await applyToJob(applyingJob.id, input);
      setApplyingJob(null);
      setApplicationNotice(input.attachProfileCv ? 'Tu postulaci\u00f3n y la copia de tu CV quedaron guardadas en tu historial de Jobly.' : 'Tu postulaci\u00f3n qued\u00f3 guardada en tu historial de Jobly.');
      setApplicationNoticeIsError(false);
    } finally {
      setApplicationSubmitting(false);
    }
  }

  async function handleCreateAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!account) { navigate('/acceso?returnUrl=%2Fempleos'); return; }
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const alertQuery = String(form.get('query') ?? '').trim();
    const alertLocation = String(form.get('location') ?? '').trim();
    const modality = String(form.get('modality') ?? '');
    if (!alertQuery && !alertLocation) { setAlertError('Escribe una palabra clave o una ubicación.'); return; }
    setAlertSubmitting(true); setAlertError(''); setAlertNotice('');
    try {
      await alertsApi.create({ query: alertQuery || undefined, location: alertLocation || undefined, modality: modality ? modality as 'presencial' | 'hibrido' | 'remoto' : undefined, frequency: 'instant' });
      setAlertCreated(true); setAlertFormOpen(false); setAlertNotice('Alerta creada; aparecerá en la campana cuando se publique una vacante compatible.');
      formElement.reset();
    } catch (error) { setAlertError(error instanceof Error ? error.message : 'No se pudo crear la alerta.'); }
    finally { setAlertSubmitting(false); }
  }

  function handleSelectJob(jobId: string) {
    setSelectedJobId(jobId);
    setShowFullDescription(false);
  }

  return (
    <div className="min-h-screen bg-white pb-16">
      {/* Encabezado de búsqueda estilo manual Jobly */}
      <section className="border-b border-line bg-white pt-5">
        <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-16">
          {/* Barra píldora dividida */}
          <div className="mx-auto flex max-w-[680px] flex-col overflow-hidden rounded-2xl border border-line bg-field sm:h-[48px] sm:flex-row sm:items-center sm:rounded-full">
            <div className="relative flex flex-1 items-center px-4 py-2.5 sm:py-0">
              <Search
                className="mr-2.5 h-4 w-4 shrink-0 text-ink-3"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                  if (e.target.value.trim()) setActiveTab('search');
                }}
                placeholder="Encuentra tu empleo ideal"
                aria-label="Encuentra tu empleo ideal"
                className="w-full bg-transparent text-[14px] text-ink placeholder:text-ink-3 focus:outline-none"
              />
            </div>

            <div className="hidden h-6 w-px bg-line-strong sm:block" />

            <div className="relative flex flex-1 items-center border-t border-line px-4 py-2.5 sm:border-t-0 sm:py-0">
              <MapPin
                className="mr-2.5 h-4 w-4 shrink-0 text-ink-3"
                aria-hidden="true"
              />
              <input
                type="text"
                value={locationQuery}
                onChange={(e) => {
                  setLocationQuery(e.target.value);
                  setPage(1);
                  if (e.target.value.trim()) setActiveTab('search');
                }}
                placeholder="Ciudad, estado o trabajo en remoto"
                aria-label="Ciudad, estado o trabajo en remoto"
                className="w-full bg-transparent text-[14px] text-ink placeholder:text-ink-3 focus:outline-none"
              />
            </div>
          </div>

          {/* Fila de pestañas centradas (Para ti / Buscar) + Crear alerta de empleo */}
          <div className="relative mt-5 flex items-center justify-between sm:justify-center">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setActiveTab('for_you')}
                className={`relative pb-3 text-[14px] font-semibold transition-colors ${
                  activeTab === 'for_you'
                    ? 'text-ink'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                Para ti
                {activeTab === 'for_you' && (
                  <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-green-700" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('search')}
                className={`relative pb-3 text-[14px] font-semibold transition-colors ${
                  activeTab === 'search'
                    ? 'text-ink'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                Buscar
                {activeTab === 'search' && (
                  <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-green-700" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => { if (!account) navigate('/acceso?returnUrl=%2Fempleos'); else { setAlertFormOpen(true); setAlertError(''); } }}
              className="inline-flex items-center gap-1.5 pb-3 text-[13px] font-semibold text-ink transition-colors hover:text-green-700 sm:absolute sm:right-0"
            >
              {alertCreated ? (
                <>
                  <BellRing className="h-4 w-4 text-green-700" />
                  <span className="text-green-700">Alerta activada</span>
                </>
              ) : (
                <>
                  <Bell className="h-4 w-4" />
                  <span>Crear alerta de empleo</span>
                </>
              )}
            </button>
          </div>
          {alertNotice && <p className="mt-3 text-sm text-green-700" role="status">{alertNotice}</p>}
        </div>
      </section>

      {/* Filtros rápidos visibles cuando está activa la pestaña "Buscar" */}
      {activeTab === 'search' && (
        <div className="border-b border-line bg-field/60">
          <div className="mx-auto flex max-w-container flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:px-16">
            {(
              [
                { id: 'all', label: 'Todas las modalidades' },
                { id: 'remoto', label: 'Remoto' },
                { id: 'hibrido', label: 'Híbrido' },
                { id: 'presencial', label: 'Presencial' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { setSelectedModality(item.id); setPage(1); }}
                className={`h-8 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                  selectedModality === item.id
                    ? 'border-ink bg-ink text-white'
                    : 'border-line-strong bg-white text-ink hover:bg-field'
                }`}
              >
                {item.label}
              </button>
            ))}

            {(query || locationQuery || selectedModality !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setLocationQuery('');
                  setSelectedModality('all');
                  setPage(1);
                }}
                className="ml-auto text-[13px] font-semibold text-green-700 hover:underline"
              >
                Restablecer búsqueda
              </button>
            )}
          </div>
        </div>
      )}

      {/* Layout principal: Columna izquierda (lista) + Columna derecha (4 tarjetas) */}
      <div className="mx-auto max-w-container px-4 pt-6 sm:px-6 lg:px-16">
        {savedError && (
          <p className="mb-4 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm text-red-700" role="alert">
            {savedError}{' '}
            <button type="button" onClick={clearSavedError} className="font-semibold underline">Cerrar</button>
          </p>
        )}
        {loadError ? (
          <div className="rounded-xl border border-line bg-white p-12 text-center shadow-xs" role="alert">
            <h2 className="text-[20px] font-bold text-ink">No pudimos cargar las vacantes</h2>
            <p className="mt-2 text-[14px] text-ink-2">{loadError}</p>
            <button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="mt-4 text-sm font-semibold text-green-700 hover:underline">
              Intentar de nuevo
            </button>
          </div>
        ) : loading && jobs.length === 0 ? (
          <div className="rounded-xl border border-line bg-white p-12 text-center text-sm text-ink-2 shadow-xs" role="status">
            Cargando vacantes…
          </div>
        ) : jobs.length === 0 && !deepLinkedJob && !deepLinkedJobId ? (
          <div className="rounded-xl border border-line bg-white p-12 text-center shadow-xs">
            <h2 className="text-[20px] font-bold text-ink">
              No encontramos vacantes que coincidan con tu búsqueda
            </h2>
            <p className="mt-2 text-[14px] text-ink-2">
              Prueba con otras palabras clave o cambia la ubicación.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[340px_1fr]">
            {/* Lista izquierda */}
            <div className="space-y-3">
              {visibleJobs.map((job) => {
                const isSelected = activeJob?.id === job.id;
                const isSaved = savedIds.includes(job.id);

                return (
                  <article
                    key={job.id}
                    onClick={() => handleSelectJob(job.id)}
                    className={`cursor-pointer rounded-xl border bg-white p-4 transition-all ${
                      isSelected
                        ? 'border-line-strong shadow-sm ring-1 ring-ink/10'
                        : 'border-line hover:border-line-strong'
                    }`}
                  >
                    {/* Fila empresa + guardar */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-xs text-[10px] font-bold ${job.companyBadgeBg} ${job.companyBadgeText}`}
                        >
                          {job.companyInitials}
                        </span>
                        <span className="text-[12px] font-medium text-ink">
                          {job.companyName}
                        </span>
                        {job.companyRating && (
                          <span className="inline-flex items-center gap-0.5 text-[12px] font-bold text-ink">
                            {job.companyRating.toFixed(1)}
                            <Star className="h-3 w-3 fill-ink text-ink" />
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={pendingIds.includes(job.id)}
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleSaveJob(job.id);
                        }}
                        aria-label={isSaved ? 'Quitar de guardados' : 'Guardar empleo'}
                        className="rounded-sm p-1 text-ink transition-colors hover:bg-field"
                      >
                        {isSaved ? (
                          <BookmarkCheck className="h-4 w-4 text-green-700" />
                        ) : (
                          <Bookmark className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    {/* Título, ubicación y salario */}
                    <h2 className="mt-2 text-[15px] font-bold leading-snug text-ink">
                      {job.title}
                    </h2>
                    <p className="mt-0.5 text-[12px] text-ink-2">
                      {job.location} <span aria-hidden="true">·</span> {formatModalityLabel(job.modality)}
                    </p>
                    <p className="mt-0.5 text-[12px] leading-snug text-ink-2">
                      {formatSalaryLine(job)}
                    </p>

                    {/* Badge Candidatura rápida + fecha */}
                    <div className="mt-3 flex items-end justify-between gap-2">
                      {job.quickApply ? (
                        <span className="inline-flex items-center gap-1 rounded-xs bg-mint-50 px-2.5 py-1 text-[11px] font-semibold text-green-700">
                          <Zap className="h-3 w-3 fill-green-700" />
                          Candidatura rápida
                        </span>
                      ) : (
                        <span />
                      )}

                      <span className="text-[11px] font-medium text-ink-3">
                        {job.postedShortLabel}
                      </span>
                    </div>
                  </article>
                );
              })}
              {totalJobs > PAGE_SIZE && (
                <div className="flex items-center justify-between pt-2">
                  <button type="button" disabled={page === 1 || loading} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-line-strong px-3 py-2 text-sm font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-50">
                    Anterior
                  </button>
                  <span className="text-xs text-ink-2">{page} / {Math.ceil(totalJobs / PAGE_SIZE)}</span>
                  <button type="button" disabled={page >= Math.ceil(totalJobs / PAGE_SIZE) || loading} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-line-strong px-3 py-2 text-sm font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-50">
                    Siguiente
                  </button>
                </div>
              )}
            </div>

            {/* Columna derecha: 4 tarjetas independientes apiladas */}
            {activeJob && (
              <div className="space-y-4">
                {/* Tarjeta 1: Encabezado de la vacante */}
                <section className="rounded-xl border border-line bg-white p-6 shadow-xs sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-[12px] font-bold ${activeJob.companyBadgeBg} ${activeJob.companyBadgeText}`}
                      >
                        {activeJob.companyInitials}
                      </span>
                      <span className="text-[15px] font-semibold text-ink">
                        {activeJob.companyName}
                      </span>
                      {activeJob.companyRating && (
                        <span className="inline-flex items-center gap-1 text-[13px] font-bold text-ink">
                          {activeJob.companyRating.toFixed(1)}
                          <Star className="h-3.5 w-3.5 fill-ink text-ink" />
                        </span>
                      )}
                    </div>

                  </div>

                  <h1 className="mt-3 text-[24px] font-bold leading-tight text-ink sm:text-[26px]">
                    {activeJob.title}
                  </h1>

                  {/* Pills de ubicación y salario */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-field px-2.5 py-1 text-[12px] font-semibold text-ink">
                      {activeJob.location}
                    </span>
                    <span className="rounded-md bg-field px-2.5 py-1 text-[12px] font-semibold text-ink">
                      {formatModalityLabel(activeJob.modality)}
                    </span>
                    <span className="rounded-md bg-field px-2.5 py-1 text-[12px] font-medium text-ink-2">
                      {formatSalaryLine(activeJob)}
                    </span>
                  </div>

                  {/* Botón Candidatura rápida + Guardar */}
                  <div className="mt-5 flex items-center gap-2.5">
                    {hasAppliedToJob(activeJob.id) ? (
                      <button
                        type="button"
                        disabled
                        className="inline-flex h-[42px] items-center gap-2 rounded-lg bg-mint-50 px-5 text-[14px] font-semibold text-green-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Ya te postulaste
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { void handleApply(activeJob); }}
                        disabled={checkingCv}
                        className="inline-flex h-[42px] items-center gap-2 rounded-lg bg-black px-5 text-[14px] font-semibold text-white transition-colors hover:bg-ink"
                      >
                        <Zap className="h-4 w-4 fill-white" />
                        <span>
                          {activeJob.applyMethod === 'external'
                            ? 'Continuar en sitio de empresa'
                            : activeJob.quickApply
                              ? 'Candidatura rápida'
                              : 'Postularme ahora'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={pendingIds.includes(activeJob.id)}
                      onClick={() => void toggleSaveJob(activeJob.id)}
                      aria-label={
                        savedIds.includes(activeJob.id)
                          ? 'Quitar de guardados'
                          : 'Guardar vacante'
                      }
                      className="flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-line-strong bg-white text-ink transition-colors hover:bg-field"
                    >
                      {savedIds.includes(activeJob.id) ? (
                        <BookmarkCheck className="h-4 w-4 text-green-700" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {applicationNotice && (
                    <p className={`mt-3 text-sm leading-5 ${applicationNoticeIsError ? 'text-red-700' : 'text-green-700'}`} role={applicationNoticeIsError ? 'alert' : 'status'}>
                      {applicationNotice}
                      {!applicationNoticeIsError && <> Puedes consultarla en{' '}<Link to="/guardados?tab=postulaciones" className="font-semibold underline">Postulaciones</Link>.</>}
                    </p>
                  )}
                  {applicationsError && (
                    <p className="mt-3 text-sm leading-5 text-red-700" role="alert">{applicationsError}</p>
                  )}
                </section>

                {/* Tarjeta 2: Habilidades solicitadas */}
                <section className="rounded-xl border border-line bg-white p-6 shadow-xs sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[19px] font-bold text-ink">Habilidades solicitadas</h2>
                    <Link to="/perfil" className="text-[13px] font-semibold text-green-700 hover:underline">Editar mi CV</Link>
                  </div>
                  {activeJob.skills.length > 0 ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {activeJob.skills.map((skill) => <span key={skill} className="rounded-full bg-field px-3 py-1.5 text-sm text-ink-2">{skill}</span>)}
                    </div>
                  ) : <p className="mt-3 text-sm text-ink-2">La empresa no especificó habilidades para esta vacante.</p>}
                </section>

                {/* Tarjeta 3: A quién buscamos / Qué harás */}
                <section className="rounded-xl border border-line bg-white p-6 shadow-xs sm:p-7">
                  <div>
                    <h3 className="text-[15px] font-bold text-ink">
                      A quién buscamos
                    </h3>
                    <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-ink-2">
                      {activeJob.lookingFor.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5">
                    <h3 className="text-[15px] font-bold text-ink">Qué harás</h3>
                    <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-ink-2">
                      {activeJob.responsibilities.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  {showFullDescription && (
                    <div className="mt-5 border-t border-line pt-4 text-[14px] text-ink-2">
                      <p>
                        <strong className="text-ink">Modalidad de trabajo:</strong>{' '}
                        {activeJob.modality === 'hibrido'
                          ? 'Híbrido'
                          : activeJob.modality === 'remoto'
                            ? '100% Remoto'
                            : 'Presencial'}
                        . Prestaciones de ley y superiores desde el primer día.
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowFullDescription((prev) => !prev)}
                    className="mt-5 text-[13px] font-bold text-green-700 hover:underline"
                  >
                    {showFullDescription ? 'Mostrar menos' : 'Mostrar más'}
                  </button>
                </section>

                {/* Tarjeta 4: Sobre la empresa */}
                <section className="rounded-xl border border-line bg-white p-6 shadow-xs sm:p-7">
                  <h2 className="text-[19px] font-bold text-ink">
                    Sobre la empresa
                  </h2>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <span className="block text-[12px] text-ink-3">Tamaño</span>
                      <span className="mt-0.5 block text-[14px] font-bold text-ink">
                        {activeJob.companySize}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[12px] text-ink-3">Sector</span>
                      <span className="mt-0.5 block text-[14px] font-bold text-ink">
                        {activeJob.companySector}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[12px] text-ink-3">Sede</span>
                      <span className="mt-0.5 block text-[14px] font-bold text-ink">
                        {activeJob.companyHq}
                      </span>
                    </div>
                  </div>

                  <Link
                    to={activeJob.companySlug ? `/empresas/${activeJob.companySlug}` : '/empresas'}
                    className="mt-5 inline-block text-[13px] font-bold text-green-700 underline hover:text-green-800"
                  >
                    Ver perfil, reseñas y sueldos
                  </Link>
                </section>
              </div>
            )}
            {!activeJob && selectedJobId === deepLinkedJobId && Boolean(deepLinkedJobId) && (
              <section className="rounded-xl border border-line bg-white p-6 text-sm text-ink-2 shadow-xs" role={deepLinkError ? 'alert' : 'status'}>
                {deepLinkError ? `No pudimos cargar la vacante seleccionada. ${deepLinkError}` : deepLinkLoading ? 'Cargando la vacante seleccionada…' : 'No encontramos la vacante seleccionada.'}
              </section>
            )}
          </div>
        )}
      </div>
      {applyingJob && (
        <QuickApplyModal
          job={applyingJob}
          cv={savedCv}
          email={account?.email ?? ''}
          submitting={applicationSubmitting || applicationsLoading}
          onClose={() => setApplyingJob(null)}
          onSubmit={handleApplicationSubmit}
        />
      )}
      {alertFormOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAlertFormOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="job-alert-title" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-green-700">Notificaciones de empleo</p><h2 id="job-alert-title" className="mt-1 text-xl font-bold text-ink">Crear alerta</h2></div><button type="button" aria-label="Cerrar" onClick={() => setAlertFormOpen(false)} className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink">×</button></div>
          <p className="mt-2 text-sm text-ink-2">Te avisaremos cuando se publique una vacante que coincida con la búsqueda.</p>
          {alertError && <p className="mt-3 text-sm text-red-700" role="alert">{alertError}</p>}
          <form onSubmit={(event) => { void handleCreateAlert(event); }} className="mt-4 space-y-3"><label className="block text-sm font-semibold text-ink">Puesto o palabras clave<input name="query" defaultValue={query} maxLength={180} placeholder="Ej. QA, diseño" className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3 outline-none focus:border-green-700" /></label><label className="block text-sm font-semibold text-ink">Ubicación<input name="location" defaultValue={locationQuery} maxLength={120} placeholder="Ciudad o estado" className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3 outline-none focus:border-green-700" /></label><label className="block text-sm font-semibold text-ink">Modalidad<select name="modality" defaultValue={selectedModality === 'all' ? '' : selectedModality} className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3"><option value="">Cualquiera</option><option value="remoto">Remoto</option><option value="hibrido">Híbrido</option><option value="presencial">Presencial</option></select></label><div className="flex flex-wrap justify-end gap-2 pt-2"><button type="button" onClick={() => setAlertFormOpen(false)} className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold">Cancelar</button><button type="submit" disabled={alertSubmitting} className="min-h-11 rounded-lg bg-black px-4 text-sm font-semibold text-white disabled:opacity-60">{alertSubmitting ? 'Guardando…' : 'Crear alerta'}</button></div></form>
        </section>
      </div>}
    </div>
  );
}
