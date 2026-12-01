import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BriefcaseBusiness, Eye, UserRound } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { ApiError } from '../services/apiClient';
import { getMyCompany } from '../services/companiesApi';
import { createJob, getManagedApplications, getManagedJobs, updateApplicationStatus, updateJobStatus, type ManagedApplication, type ManagedJob } from '../services/jobsApi';
import type { Company } from '../types/jobly';

const fieldClass = 'mt-1.5 h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-sm text-ink outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const areaClass = 'mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const applicationStatuses = [
  ['submitted', 'Recibida'], ['reviewing', 'En revisión'], ['interview', 'Entrevista'], ['hired', 'Contratada'], ['rejected', 'Rechazada'],
] as const;

function lines(value: FormDataEntryValue | null) {
  return String(value ?? '').split(/[\n,]/).map((entry) => entry.trim()).filter(Boolean);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(new Date(value));
}

function applicationStatusLabel(status: string) {
  return applicationStatuses.find(([value]) => value === status)?.[1] ?? (status === 'sent' ? 'Recibida' : status === 'in_review' ? 'En revisión' : status);
}

export function CompanyDashboardPage() {
  const { account, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<ManagedJob[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [applications, setApplications] = useState<ManagedApplication[]>([]);
  const [selectedApplicationId, setSelectedApplicationId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingApplications, setLoadingApplications] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showJobForm, setShowJobForm] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (authLoading) return;
    if (!account) {
      navigate('/acceso?returnUrl=%2Fempresa%2Fpanel', { replace: true });
      return;
    }
    let active = true;
    void (async () => {
      try {
        const currentCompany = await getMyCompany();
        const currentJobs = await getManagedJobs();
        if (!active) return;
        setCompany(currentCompany);
        setJobs(currentJobs);
        setSelectedJobId((current) => current || currentJobs[0]?.job.id || '');
      } catch (loadError: unknown) {
        if (!active) return;
        if (loadError instanceof ApiError && loadError.status === 404) navigate('/para-empresas', { replace: true });
        else setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar el panel de empresa.');
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [account, authLoading, navigate]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setLoadingApplications(Boolean(selectedJobId));
      setSelectedApplicationId('');
      if (!selectedJobId) { setApplications([]); return; }
      void getManagedApplications(selectedJobId)
        .then((items) => {
          if (!active) return;
          setApplications(items);
          setSelectedApplicationId(items[0]?.id ?? '');
        })
        .catch((loadError: unknown) => { if (active) setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar las candidaturas.'); })
        .finally(() => { if (active) setLoadingApplications(false); });
    });
    return () => { active = false; };
  }, [selectedJobId]);

  const selectedJob = jobs.find((item) => item.job.id === selectedJobId);
  const selectedApplication = useMemo(() => applications.find((item) => item.id === selectedApplicationId) ?? null, [applications, selectedApplicationId]);

  async function refreshJobs() {
    const fresh = await getManagedJobs();
    setJobs(fresh);
  }

  async function handleCreateJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const skillList = lines(data.get('skills'));
    const lookingFor = lines(data.get('lookingFor'));
    const responsibilities = lines(data.get('responsibilities'));
    const minRaw = String(data.get('salaryMin') ?? '').trim();
    const maxRaw = String(data.get('salaryMax') ?? '').trim();
    const salaryMin = minRaw ? Number(minRaw) : null;
    const salaryMax = maxRaw ? Number(maxRaw) : null;
    const nextErrors: Record<string, string> = {};
    const title = String(data.get('title') ?? '').trim();
    const location = String(data.get('location') ?? '').trim();
    if (!title || title.length > 180) nextErrors.title = 'Escribe un puesto de máximo 180 caracteres.';
    if (!location || location.length > 120) nextErrors.location = 'Escribe una ubicación de máximo 120 caracteres.';
    if (!skillList.length || skillList.length > 30 || skillList.some((item) => item.length > 60)) nextErrors.skills = 'Agrega de 1 a 30 habilidades de hasta 60 caracteres cada una.';
    if (!lookingFor.length || lookingFor.length > 20 || lookingFor.some((item) => item.length > 240)) nextErrors.lookingFor = 'Agrega de 1 a 20 requisitos de hasta 240 caracteres cada uno.';
    if (!responsibilities.length || responsibilities.length > 20 || responsibilities.some((item) => item.length > 500)) nextErrors.responsibilities = 'Agrega de 1 a 20 responsabilidades de hasta 500 caracteres cada una.';
    if ((salaryMin !== null && (!Number.isInteger(salaryMin) || salaryMin <= 0)) || (salaryMax !== null && (!Number.isInteger(salaryMax) || salaryMax <= 0)) || (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax)) nextErrors.salaryMin = 'Los salarios deben ser mayores que cero y el mínimo no puede superar al máximo.';
    if (Object.keys(nextErrors).length) { setFieldErrors(nextErrors); return; }
    setSaving(true);
    setError('');
    setNotice('');
    setFieldErrors({});
    try {
      const created = await createJob({
        title,
        location,
        modality: String(data.get('modality')) as 'presencial' | 'hibrido' | 'remoto',
        salaryMin, salaryMax, skills: skillList, lookingFor, responsibilities,
      });
      await refreshJobs();
      setSelectedJobId(created.id);
      setShowJobForm(false);
      setNotice('La vacante quedó publicada.');
    } catch (saveError) {
      if (saveError instanceof ApiError && saveError.fieldErrors) setFieldErrors(saveError.fieldErrors);
      setError(saveError instanceof Error ? saveError.message : 'No se pudo publicar la vacante.');
    } finally { setSaving(false); }
  }

  async function handleJobStatus(jobId: string, status: 'open' | 'paused' | 'closed') {
    setError('');
    try {
      await updateJobStatus(jobId, status);
      await refreshJobs();
      setNotice('Se actualizó el estado de la vacante.');
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'No se pudo actualizar la vacante.'); }
  }

  async function handleApplicationStatus(applicationId: string, status: 'submitted' | 'reviewing' | 'interview' | 'rejected' | 'hired') {
    if (!selectedJobId) return;
    setError('');
    try {
      await updateApplicationStatus(selectedJobId, applicationId, status);
      setApplications((current) => current.map((item) => item.id === applicationId ? { ...item, status } : item));
      setNotice('Se actualizó el estado de la candidatura.');
      await refreshJobs();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'No se pudo actualizar la candidatura.'); }
  }

  if (authLoading || loading) return <main className="min-h-[65vh] bg-field px-4 py-16 text-center text-sm text-ink-2" role="status">Cargando el panel…</main>;
  if (!account || !company) return null;

  return (
    <main className="min-h-[70vh] bg-field px-4 py-6 sm:px-6 sm:py-9">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-sm font-semibold text-green-700">Portal de reclutadores</p><h1 className="mt-1 text-3xl font-bold text-ink">{company.name}</h1><p className="mt-1 text-sm text-ink-2">{company.industry} · {company.hq} · {company.size}</p></div>
          <button type="button" onClick={() => { setShowJobForm((value) => !value); setError(''); setFieldErrors({}); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink"><BriefcaseBusiness className="h-4 w-4" />{showJobForm ? 'Cerrar formulario' : '+ Publicar vacante'}</button>
        </div>
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950">Prototipo académico: gestiona únicamente empresas, vacantes y postulaciones sintéticas.</p>
        {error && <p className="mt-4 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700" role="alert">{error}</p>}
        {notice && <p className="mt-4 rounded-lg border border-green-200 bg-white p-3 text-sm text-green-800" role="status">{notice}</p>}

        {showJobForm && <form onSubmit={(event) => { void handleCreateJob(event); }} className="mt-5 rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6" noValidate>
          <h2 className="text-xl font-bold text-ink">Publicar vacante</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm font-semibold text-ink">Puesto<input className={fieldClass} name="title" maxLength={180} required />{fieldErrors.title && <span className="text-xs font-normal text-red-700">{fieldErrors.title}</span>}</label>
            <label className="text-sm font-semibold text-ink">Ubicación<input className={fieldClass} name="location" maxLength={120} required placeholder="Ej. Remoto o Guadalajara" />{fieldErrors.location && <span className="text-xs font-normal text-red-700">{fieldErrors.location}</span>}</label>
            <label className="text-sm font-semibold text-ink">Modalidad<select className={fieldClass} name="modality" defaultValue="presencial"><option value="presencial">Presencial</option><option value="hibrido">Híbrido</option><option value="remoto">Remoto</option></select>{fieldErrors.modality && <span className="text-xs font-normal text-red-700">{fieldErrors.modality}</span>}</label>
            <label className="text-sm font-semibold text-ink">Sueldo mínimo mensual (MXN)<input className={fieldClass} name="salaryMin" type="number" min="1" step="1" placeholder="Opcional" />{fieldErrors.salaryMin && <span className="text-xs font-normal text-red-700">{fieldErrors.salaryMin}</span>}</label>
            <label className="text-sm font-semibold text-ink">Sueldo máximo mensual (MXN)<input className={fieldClass} name="salaryMax" type="number" min="1" step="1" placeholder="Opcional" />{fieldErrors.salaryMax && <span className="text-xs font-normal text-red-700">{fieldErrors.salaryMax}</span>}</label>
            <label className="text-sm font-semibold text-ink">Habilidades <span className="font-normal text-ink-3">(una por renglón)</span><textarea className={areaClass} name="skills" rows={3} maxLength={2000} placeholder="Ej. TypeScript" />{fieldErrors.skills && <span className="text-xs font-normal text-red-700">{fieldErrors.skills}</span>}</label>
            <label className="text-sm font-semibold text-ink">Requisitos <span className="font-normal text-ink-3">(uno por renglón)</span><textarea className={areaClass} name="lookingFor" rows={3} maxLength={5000} />{fieldErrors.lookingFor && <span className="text-xs font-normal text-red-700">{fieldErrors.lookingFor}</span>}</label>
            <label className="text-sm font-semibold text-ink">Responsabilidades <span className="font-normal text-ink-3">(una por renglón)</span><textarea className={areaClass} name="responsibilities" rows={3} maxLength={5000} />{fieldErrors.responsibilities && <span className="text-xs font-normal text-red-700">{fieldErrors.responsibilities}</span>}</label>
          </div>
          <button disabled={saving} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Publicando…' : 'Publicar vacante'}</button>
        </form>}

        <section className="mt-6 grid gap-5 xl:grid-cols-[minmax(300px,0.8fr)_minmax(0,1.7fr)]">
          <div className="rounded-xl border border-line bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-ink">Vacantes</h2><span className="text-sm text-ink-2">{jobs.length}</span></div>
            {jobs.length === 0 ? <div className="mt-4 rounded-lg bg-field p-5 text-center"><BriefcaseBusiness className="mx-auto h-6 w-6 text-ink-3" /><p className="mt-2 text-sm text-ink-2">Aún no publicas vacantes.</p></div> : <div className="mt-4 space-y-3">
              {jobs.map(({ job, applicationsCount }) => <article key={job.id} className={`rounded-lg border p-3 ${selectedJobId === job.id ? 'border-green-700 ring-1 ring-green-700/20' : 'border-line'}`}>
                <button type="button" onClick={() => setSelectedJobId(job.id)} className="block w-full text-left"><span className="font-semibold text-ink">{job.title}</span><span className="mt-1 block text-xs text-ink-2">{job.location} · {job.modality}</span><span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-green-700"><UserRound className="h-3.5 w-3.5" />{applicationsCount} postulaciones</span></button>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${job.status === 'open' ? 'bg-mint-50 text-green-700' : job.status === 'paused' ? 'bg-amber-50 text-amber-800' : 'bg-field text-ink-2'}`}>{job.status === 'open' ? 'Abierta' : job.status === 'paused' ? 'Pausada' : 'Cerrada'}</span><select aria-label={`Cambiar estado de ${job.title}`} className="max-w-36 rounded-md border border-line px-2 py-1.5 text-xs" value={job.status} onChange={(event) => { void handleJobStatus(job.id, event.target.value as 'open' | 'paused' | 'closed'); }}><option value="open">Abierta</option><option value="paused">Pausada</option><option value="closed">Cerrada</option></select></div>
              </article>)}
            </div>}
          </div>

          <div className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-bold text-ink">Postulantes</h2><p className="text-sm text-ink-2">{selectedJob?.job.title ?? 'Selecciona una vacante'}</p></div>{selectedJob && <span className="text-sm text-ink-2">{applications.length} candidaturas</span>}</div>
            {!selectedJob ? <p className="mt-5 rounded-lg bg-field p-5 text-sm text-ink-2">Publica o selecciona una vacante para revisar candidaturas.</p> : loadingApplications ? <p className="mt-5 text-sm text-ink-2" role="status">Cargando postulantes…</p> : applications.length === 0 ? <p className="mt-5 rounded-lg bg-field p-5 text-sm text-ink-2">Esta vacante todavía no tiene postulaciones.</p> : <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-[minmax(210px,0.72fr)_minmax(0,1.4fr)]">
              <div className="space-y-2">
                {applications.map((application) => <button key={application.id} type="button" onClick={() => setSelectedApplicationId(application.id)} className={`w-full rounded-lg border p-3 text-left ${selectedApplicationId === application.id ? 'border-green-700 bg-mint-50/60' : 'border-line hover:bg-field'}`}>
                  <span className="block truncate text-sm font-semibold text-ink">{application.cvSnapshot?.fullName || 'Candidato/a'}</span><span className="mt-0.5 block truncate text-xs text-ink-2">{application.cvSnapshot?.title || 'Sin CV adjunto'}</span><span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-3"><span>{formatDate(application.appliedAt)}</span><span>{applicationStatusLabel(application.status)}</span></span>
                </button>)}
              </div>
              {selectedApplication && <article className="min-w-0 rounded-lg border border-line p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-green-700">Perfil del postulante</p><h3 className="mt-1 break-words text-xl font-bold text-ink">{selectedApplication.cvSnapshot?.fullName || 'Candidato/a'}</h3><p className="mt-1 text-sm font-semibold text-ink-2">{selectedApplication.cvSnapshot?.title || 'No adjuntó CV'}</p></div><label className="shrink-0 text-xs font-semibold text-ink-2">Estado<select className="mt-1 block h-10 w-full rounded-lg border border-line-strong bg-white px-2 text-sm text-ink" value={selectedApplication.status === 'sent' ? 'submitted' : selectedApplication.status === 'in_review' ? 'reviewing' : selectedApplication.status} onChange={(event) => { void handleApplicationStatus(selectedApplication.id, event.target.value as 'submitted' | 'reviewing' | 'interview' | 'rejected' | 'hired'); }}><option value="submitted">Recibida</option><option value="reviewing">En revisión</option><option value="interview">Entrevista</option><option value="hired">Contratada</option><option value="rejected">Rechazada</option></select></label></div>
                <div className="mt-4 grid gap-2 rounded-lg bg-field p-3 text-sm sm:grid-cols-2"><p className="break-all"><span className="font-semibold">Correo:</span> {selectedApplication.contactEmail}</p>{selectedApplication.contactPhone && <p><span className="font-semibold">Teléfono:</span> {selectedApplication.contactPhone}</p>}<p><span className="font-semibold">Postulación:</span> {formatDate(selectedApplication.appliedAt)}</p></div>
                {selectedApplication.coverLetter && <section className="mt-4"><h4 className="text-sm font-bold text-ink">Carta de presentación</h4><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink-2">{selectedApplication.coverLetter}</p></section>}
                {selectedApplication.cvSnapshot ? <>
                  {selectedApplication.cvSnapshot.summary && <section className="mt-4"><h4 className="text-sm font-bold text-ink">Resumen</h4><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink-2">{selectedApplication.cvSnapshot.summary}</p></section>}
                  {selectedApplication.cvSnapshot.location && <p className="mt-3 text-sm text-ink-2">Ubicación: {selectedApplication.cvSnapshot.location}</p>}
                  {(selectedApplication.cvSnapshot.skills?.length ?? 0) > 0 && <section className="mt-4"><h4 className="text-sm font-bold text-ink">Habilidades</h4><div className="mt-2 flex flex-wrap gap-2">{selectedApplication.cvSnapshot.skills?.map((skill) => <span key={skill} className="rounded-full bg-field px-3 py-1 text-xs text-ink-2">{skill}</span>)}</div></section>}
                  {(selectedApplication.cvSnapshot.experience?.length ?? 0) > 0 && <section className="mt-4"><h4 className="text-sm font-bold text-ink">Experiencia</h4><ul className="mt-2 space-y-3">{selectedApplication.cvSnapshot.experience?.map((item, index) => <li key={`${item.company}-${index}`} className="border-l-2 border-green-700 pl-3"><p className="text-sm font-semibold text-ink">{item.position} · {item.company}</p><p className="text-xs text-ink-2">{[item.start, item.current ? 'Actual' : item.end, item.location].filter(Boolean).join(' · ')}</p>{item.description && <p className="mt-1 whitespace-pre-wrap text-sm text-ink-2">{item.description}</p>}</li>)}</ul></section>}
                  {(selectedApplication.cvSnapshot.education?.length ?? 0) > 0 && <section className="mt-4"><h4 className="text-sm font-bold text-ink">Educación</h4><ul className="mt-2 space-y-2">{selectedApplication.cvSnapshot.education?.map((item, index) => <li key={`${item.institution}-${index}`}><p className="text-sm font-semibold text-ink">{item.program} · {item.institution}</p><p className="text-xs text-ink-2">{[item.start, item.end].filter(Boolean).join(' · ')}</p></li>)}</ul></section>}
                </> : <div className="mt-4 rounded-lg border border-dashed border-line-strong p-4 text-center"><Eye className="mx-auto h-5 w-5 text-ink-3" /><p className="mt-2 text-sm text-ink-2">El candidato postuló sin adjuntar CV.</p><Link to="/ayuda" className="mt-1 inline-block text-xs font-semibold text-green-700 underline">Ayuda sobre postulaciones</Link></div>}
              </article>}
            </div>}
          </div>
        </section>
      </div>
    </main>
  );
}



