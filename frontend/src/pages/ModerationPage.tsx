import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { reviewsApi, type ReviewView } from '../services/reviewsApi';
import { salariesApi, type SalaryReport } from '../services/salariesApi';
import { interviewsApi, type InterviewReport } from '../services/interviewsApi';

export function ModerationPage() {
  const { account, loading: authLoading } = useAuth();
  const [reviews, setReviews] = useState<ReviewView[]>([]);
  const [salaries, setSalaries] = useState<SalaryReport[]>([]);
  const [interviews, setInterviews] = useState<InterviewReport[]>([]);
  const [tab, setTab] = useState<'reviews' | 'salaries' | 'interviews'>('reviews');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const authorized = account?.role === 'moderator' || account?.role === 'admin';

  useEffect(() => {
    if (authLoading || !authorized) return;
    let active = true;
    void Promise.all([reviewsApi.pending(), salariesApi.pending(), interviewsApi.pending()])
      .then(([reviewItems, salaryItems, interviewItems]) => { if (active) { setReviews(reviewItems); setSalaries(salaryItems); setInterviews(interviewItems); } })
      .catch((loadError: unknown) => { if (active) setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar la cola de moderación.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authorized, authLoading]);

  async function moderateReview(id: string, status: 'approved' | 'rejected') {
    setBusyId(id); setError(''); setNotice('');
    try {
      await reviewsApi.moderate(id, status);
      setReviews((current) => current.filter((item) => item.id !== id));
      setNotice(status === 'approved' ? 'Reseña aprobada; se actualizaron las métricas de empresa.' : 'Reseña rechazada.');
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo moderar la reseña.'); }
    finally { setBusyId(null); }
  }

  async function moderateSalary(id: string, status: 'approved' | 'rejected') {
    setBusyId(id); setError(''); setNotice('');
    try {
      await salariesApi.moderate(id, status);
      setSalaries((current) => current.filter((item) => item.id !== id));
      setNotice(status === 'approved' ? 'Reporte salarial aprobado.' : 'Reporte salarial rechazado.');
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo moderar el reporte.'); }
    finally { setBusyId(null); }
  }

  async function moderateInterview(id: string, status: 'approved' | 'rejected') {
    setBusyId(id); setError(''); setNotice('');
    try {
      await interviewsApi.moderate(id, status);
      setInterviews((current) => current.filter((item) => item.id !== id));
      setNotice(status === 'approved' ? 'Experiencia de entrevista aprobada.' : 'Experiencia de entrevista rechazada.');
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo moderar la entrevista.'); }
    finally { setBusyId(null); }
  }

  if (authLoading) return <main className="min-h-[60vh] bg-field px-4 py-14 text-center text-sm text-ink-2" role="status">Cargando moderación…</main>;
  if (!account) return <main className="min-h-[60vh] bg-field px-4 py-14 text-center"><h1 className="text-2xl font-bold text-ink">Inicia sesión para continuar</h1><Link to="/acceso" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-black px-5 text-sm font-semibold text-white">Ir a acceso</Link></main>;
  if (!authorized) return <main className="min-h-[60vh] bg-field px-4 py-14 text-center"><ShieldCheck className="mx-auto h-8 w-8 text-ink-3" /><h1 className="mt-3 text-2xl font-bold text-ink">Acceso restringido</h1><p className="mt-2 text-sm text-ink-2">Esta sección está disponible para cuentas moderadoras.</p></main>;
  if (loading) return <main className="min-h-[60vh] bg-field px-4 py-14 text-center text-sm text-ink-2" role="status">Cargando moderación…</main>;

  const actions = (id: string, moderate: (id: string, status: 'approved' | 'rejected') => void) => <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4"><button type="button" disabled={busyId === id} onClick={() => { void moderate(id, 'approved'); }} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-green-700 px-4 text-sm font-semibold text-white disabled:opacity-60"><Check className="h-4 w-4" />Aprobar</button><button type="button" disabled={busyId === id} onClick={() => { void moderate(id, 'rejected'); }} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"><X className="h-4 w-4" />Rechazar</button></div>;
  const money = (value: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(value);
  return <main className="min-h-[70vh] bg-field px-4 py-8 sm:px-6 sm:py-10"><div className="mx-auto max-w-5xl">
    <p className="text-sm font-semibold text-green-700">Herramientas de confianza</p><h1 className="mt-1 text-3xl font-bold text-ink">Moderación</h1><p className="mt-2 text-sm text-ink-2">Revisa aportaciones antes de publicarlas.</p>
    {error && <p className="mt-5 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700" role="alert">{error}</p>}{notice && <p className="mt-5 rounded-lg border border-green-200 bg-white p-3 text-sm text-green-800" role="status">{notice}</p>}
    <div className="mt-6 flex flex-wrap gap-2 border-b border-line" role="tablist" aria-label="Tipo de contenido pendiente"><button type="button" role="tab" aria-selected={tab === 'reviews'} onClick={() => setTab('reviews')} className={`min-h-11 border-b-2 px-3 text-sm font-semibold ${tab === 'reviews' ? 'border-green-700 text-green-700' : 'border-transparent text-ink-2'}`}>Reseñas ({reviews.length})</button><button type="button" role="tab" aria-selected={tab === 'salaries'} onClick={() => setTab('salaries')} className={`min-h-11 border-b-2 px-3 text-sm font-semibold ${tab === 'salaries' ? 'border-green-700 text-green-700' : 'border-transparent text-ink-2'}`}>Sueldos ({salaries.length})</button><button type="button" role="tab" aria-selected={tab === 'interviews'} onClick={() => setTab('interviews')} className={`min-h-11 border-b-2 px-3 text-sm font-semibold ${tab === 'interviews' ? 'border-green-700 text-green-700' : 'border-transparent text-ink-2'}`}>Entrevistas ({interviews.length})</button></div>
    {tab === 'reviews' && <section className="mt-5 space-y-4" aria-label="Reseñas pendientes">{reviews.length === 0 && <div className="rounded-xl border border-line bg-white p-8 text-center"><Check className="mx-auto h-7 w-7 text-green-700" /><p className="mt-2 font-semibold text-ink">No hay reseñas pendientes</p></div>}{reviews.map((review) => <article key={review.id} className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6"><p className="text-sm font-semibold text-green-700">{review.companyName}</p><h2 className="mt-1 text-lg font-bold text-ink">{review.title}</h2><p className="mt-1 text-sm text-ink-2">{review.jobTitle} · {review.location} · {review.rating}/5</p><div className="mt-4 grid gap-4 sm:grid-cols-2"><div><h3 className="text-sm font-bold text-ink">Lo mejor</h3><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink-2">{review.pros}</p></div><div><h3 className="text-sm font-bold text-ink">Por mejorar</h3><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink-2">{review.cons}</p></div></div>{actions(review.id, moderateReview)}</article>)}</section>}
    {tab === 'salaries' && <section className="mt-5 space-y-4" aria-label="Sueldos pendientes">{salaries.length === 0 && <div className="rounded-xl border border-line bg-white p-8 text-center"><Check className="mx-auto h-7 w-7 text-green-700" /><p className="mt-2 font-semibold text-ink">No hay sueldos pendientes</p></div>}{salaries.map((salary) => <article key={salary.id} className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6"><h2 className="text-lg font-bold text-ink">{salary.jobTitle}</h2><p className="mt-1 text-sm text-ink-2">{salary.location} · {salary.yearsExperience} años de experiencia</p><p className="mt-2 font-semibold text-ink">{money(salary.totalCompensation)} / {salary.period === 'annual' ? 'año' : 'mes'}</p><p className="mt-1 text-xs text-ink-3">Empresa {salary.companyId} · {salary.reportedAt}</p>{actions(salary.id, moderateSalary)}</article>)}</section>}
    {tab === 'interviews' && <section className="mt-5 space-y-4" aria-label="Entrevistas pendientes">{interviews.length === 0 && <div className="rounded-xl border border-line bg-white p-8 text-center"><Check className="mx-auto h-7 w-7 text-green-700" /><p className="mt-2 font-semibold text-ink">No hay entrevistas pendientes</p></div>}{interviews.map((item) => <article key={item.id} className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6"><h2 className="text-lg font-bold text-ink">{item.jobTitle}</h2><p className="mt-1 text-sm text-ink-2">{item.location} · {item.date} · {item.experience} · {item.difficulty}</p><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink-2">{item.description}</p><ul className="mt-3 list-inside list-disc text-sm text-ink-2">{item.questions.map((question, index) => <li key={`${item.id}-${index}`}>{question.question}</li>)}</ul>{actions(item.id, moderateInterview)}</article>)}</section>}
  </div></main>;
}
