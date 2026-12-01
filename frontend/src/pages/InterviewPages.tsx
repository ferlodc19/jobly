import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ClipboardList } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { getCompany } from '../services/companiesApi';
import { interviewsApi, type InterviewReport, type InterviewSearchResult, type InterviewOutcomeApi, type InterviewExperienceApi, type InterviewDifficultyApi } from '../services/interviewsApi';
import type { Company } from '../types/jobly';

const shell = 'min-h-[65vh] bg-field px-4 py-8 sm:px-6 sm:py-10';
const card = 'rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6';
const input = 'mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const button = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink disabled:opacity-60';

const outcomeLabels = { accepted: 'Recibió oferta', declined: 'Rechazó la oferta', no_offer: 'No recibió oferta' };
const experienceLabels = { positive: 'Positiva', neutral: 'Neutral', negative: 'Negativa' };
const difficultyLabels = { easy: 'Fácil', medium: 'Media', hard: 'Difícil' };

export function InterviewsPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { account } = useAuth();
  const now = new Date();
  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const [company, setCompany] = useState<Company | null>(null);
  const [result, setResult] = useState<InterviewSearchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    void getCompany(slug).then((value) => { if (active) setCompany(value); })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'No encontramos la empresa.'); });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    if (!company) return;
    let active = true;
    void interviewsApi.list(company.id).then((value) => { if (active) setResult(value); })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'No se pudieron cargar las entrevistas.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [company]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!company) return;
    const formElement = event.currentTarget;
    setError(''); setNotice(''); setFieldErrors({});
    const form = new FormData(event.currentTarget);
    const questionLines = String(form.get('questions') ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
    const input = {
      jobTitle: String(form.get('jobTitle') ?? '').trim(),
      location: String(form.get('location') ?? '').trim(),
      date: String(form.get('date') ?? ''),
      outcome: String(form.get('outcome') ?? '') as InterviewOutcomeApi,
      experience: String(form.get('experience') ?? '') as InterviewExperienceApi,
      difficulty: String(form.get('difficulty') ?? '') as InterviewDifficultyApi,
      source: String(form.get('source') ?? 'online'),
      description: String(form.get('description') ?? '').trim(),
      questions: questionLines.map((question) => ({ question })),
    };
    const errors: Record<string, string> = {};
    if (!input.jobTitle || input.jobTitle.length > 150) errors.jobTitle = 'Escribe un puesto (máximo 150 caracteres).';
    if (!input.location || input.location.length > 120) errors.location = 'Escribe una ubicación general (máximo 120 caracteres).';
    if (!input.date || input.date > localToday) errors.date = 'Selecciona una fecha válida que no sea futura.';
    if (input.description.length < 20 || input.description.length > 5000) errors.description = 'Escribe entre 20 y 5000 caracteres.';
    if (questionLines.length < 1 || questionLines.length > 20) errors.questions = 'Agrega entre 1 y 20 preguntas, una por línea.';
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }
    setBusy(true);
    try {
      const created = await interviewsApi.create(company.id, input);
      setNotice(created.message);
      setFormOpen(false);
      formElement.reset();
    } catch (e) {
      if (e && typeof e === 'object' && 'fieldErrors' in e) setFieldErrors((e as { fieldErrors?: Record<string, string> }).fieldErrors ?? {});
      setError(e instanceof Error ? e.message : 'No se pudo enviar la experiencia.');
    } finally { setBusy(false); }
  }

  if (!company && loading) return <main className={shell}>Cargando empresa…</main>;
  if (!company) return <main className={shell}><section className={`${card} mx-auto max-w-xl text-center`}><h1 className="text-2xl font-bold">No encontramos esa empresa</h1><p className="mt-2 text-sm text-ink-2">{error}</p><Link to="/empresas" className="mt-4 inline-block font-semibold text-green-700">Ver empresas</Link></section></main>;
  const stats = result?.summary;
  return <main className={shell}><div className="mx-auto max-w-4xl">
    <Link to={`/empresas/${company.slug}`} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2 hover:text-green-700"><ArrowLeft className="h-4 w-4" /> Perfil de {company.name}</Link>
    <header className="flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-semibold text-green-700">Experiencias de candidatos</p><h1 className="mt-1 text-3xl font-bold text-ink">Entrevistas en {company.name}</h1><p className="mt-2 text-sm text-ink-2">Reportes aprobados con datos sintéticos del proyecto.</p></div>{account ? <button className={button} type="button" onClick={() => setFormOpen((open) => !open)}><ClipboardList className="mr-2 h-4 w-4" />Compartir experiencia</button> : <Link to="/acceso" className={button}>Inicia sesión para compartir</Link>}</header>
    {error && <p className="mb-4 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700" role="alert">{error}</p>}{notice && <p className="mb-4 rounded-lg border border-green-200 bg-white p-3 text-sm text-green-800" role="status">{notice}</p>}
    {formOpen && <section className={`${card} mb-5`}><h2 className="text-xl font-bold text-ink">Comparte una experiencia sintética</h2><p className="mt-2 text-sm text-ink-2">No incluyas nombres, datos de contacto, información confidencial ni experiencias reales.</p><form onSubmit={(event) => { void submit(event); }} className="mt-5 space-y-4">
      <label className="block text-sm font-semibold text-ink">Puesto<input className={input} name="jobTitle" maxLength={150} required />{fieldErrors.jobTitle && <small className="text-red-700">{fieldErrors.jobTitle}</small>}</label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-ink">Ubicación general<input className={input} name="location" maxLength={120} required />{fieldErrors.location && <small className="text-red-700">{fieldErrors.location}</small>}</label><label className="block text-sm font-semibold text-ink">Fecha<input className={input} name="date" type="date" max={localToday} required aria-invalid={Boolean(fieldErrors.date)} />{fieldErrors.date && <small className="text-red-700">{fieldErrors.date}</small>}</label></div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-ink">Resultado<select className={input} name="outcome"><option value="no_offer">Sin oferta</option><option value="accepted">Recibí oferta</option><option value="declined">Rechacé la oferta</option></select></label><label className="block text-sm font-semibold text-ink">Experiencia<select className={input} name="experience"><option value="positive">Positiva</option><option value="neutral">Neutral</option><option value="negative">Negativa</option></select></label></div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-ink">Dificultad<select className={input} name="difficulty"><option value="medium">Media</option><option value="easy">Fácil</option><option value="hard">Difícil</option></select></label><label className="block text-sm font-semibold text-ink">Origen<select className={input} name="source"><option value="online">En línea</option><option value="referral">Recomendación</option><option value="recruiter">Reclutador</option></select></label></div>
      <label className="block text-sm font-semibold text-ink">Descripción del proceso<textarea className="mt-1.5 min-h-28 w-full rounded-lg border border-line-strong p-3 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" name="description" minLength={20} maxLength={5000} required />{fieldErrors.description && <small className="text-red-700">{fieldErrors.description}</small>}</label>
      <label className="block text-sm font-semibold text-ink">Preguntas (una por línea)<textarea className="mt-1.5 min-h-24 w-full rounded-lg border border-line-strong p-3 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" name="questions" required />{fieldErrors.questions && <small className="text-red-700">{fieldErrors.questions}</small>}</label>
      <button disabled={busy} className={button} type="submit">{busy ? 'Enviando…' : 'Enviar a moderación'}</button>
    </form></section>}
    {stats && <section className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Métricas de entrevistas"><Metric label="Reportes" value={String(stats.count)} /><Metric label="Experiencia positiva" value={`${stats.positivePct}%`} /><Metric label="Recibió oferta" value={`${stats.acceptedPct}%`} /><Metric label="Dificultad promedio" value={`${stats.averageDifficulty}/3`} /></section>}
    {loading ? <p role="status" className="text-sm text-ink-2">Cargando experiencias…</p> : <div className="space-y-4">{result?.items.map((interview) => <InterviewCard key={interview.id} interview={interview} />)}{!result?.items.length && <p className={card}>Todavía no hay experiencias aprobadas para esta empresa.</p>}</div>}
  </div></main>;
}

function Metric({ label, value }: { label: string; value: string }) { return <article className={card}><p className="text-sm text-ink-2">{label}</p><p className="mt-1 text-xl font-bold text-ink">{value}</p></article>; }

function InterviewCard({ interview }: { interview: InterviewReport }) {
  return <article className={card}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold text-ink">{interview.jobTitle}</h2><p className="mt-1 text-sm text-ink-2">{interview.location} · {interview.date} · {experienceLabels[interview.experience]} · Dificultad {difficultyLabels[interview.difficulty]}</p></div><span className="rounded-full bg-mint-50 px-3 py-1 text-sm font-semibold text-green-700">{outcomeLabels[interview.outcome]}</span></div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-ink-2">{interview.description}</p><h3 className="mt-5 font-semibold text-ink">Preguntas del proceso</h3><ul className="mt-2 list-inside list-disc space-y-2 text-sm text-ink-2">{interview.questions.map((item, index) => <li key={`${interview.id}-${index}`}>{item.question}{item.suggestedAnswer && <p className="ml-5 mt-1 text-ink-3">Sugerencia: {item.suggestedAnswer}</p>}</li>)}</ul></article>;
}
