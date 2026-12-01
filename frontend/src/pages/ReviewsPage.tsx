import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MessageSquareText, Star, ThumbsUp } from 'lucide-react';
import type { Company } from '../types/jobly';
import { useAuth } from '../context/useAuth';
import { getCompany } from '../services/companiesApi';
import { reviewsApi, type ReviewView } from '../services/reviewsApi';

function Rating({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold text-ink">
      {value.toFixed(1)}
      <Star className="h-4 w-4 fill-green-500 text-green-500" aria-hidden="true" />
      <span className="sr-only">de 5 estrellas</span>
    </span>
  );
}

export function ReviewsPage() {
  const { slug } = useParams<{ slug: string }>();
  const [company, setCompany] = useState<Company | null>(null);
  const [reviews, setReviews] = useState<ReviewView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [voteError, setVoteError] = useState('');
  const [votingId, setVotingId] = useState<string | null>(null);
  const { account } = useAuth();

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!slug) {
        setError('No encontramos esa empresa.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const companyResult = await getCompany(slug);
        const reviewResult = await reviewsApi.byCompany({ companyId: companyResult.id, page: 1, pageSize: 3 });
        if (!active) return;
        setCompany(companyResult);
        setReviews(reviewResult.items);
      } catch (loadError) {
        if (!active) return;
        setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar las reseñas.');
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => { active = false; };
  }, [slug]);

  if (loading) {
    return <main className="min-h-[60vh] bg-field px-4 py-12 text-center text-sm text-ink-2" role="status">Cargando reseñas…</main>;
  }

  if (error || !company) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-field px-4 py-12">
        <section className="max-w-md rounded-xl border border-line bg-white p-8 text-center">
          <h1 className="text-2xl font-bold text-ink">{company ? 'No pudimos cargar las reseñas' : 'No encontramos esa empresa'}</h1>
          {error && <p className="mt-2 text-sm leading-6 text-ink-2" role="alert">{error}</p>}
          <Link to={company ? `/empresas/${company.slug}` : '/empresas'} className="mt-5 inline-flex min-h-10 items-center gap-2 font-semibold text-green-700 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Volver al perfil de empresa
          </Link>
        </section>
      </main>
    );
  }

  const averageRating = company.rating;

  async function toggleHelpful(reviewId: string) {
    if (!account) return;
    setVotingId(reviewId);
    setVoteError('');
    try {
      const result = await reviewsApi.toggleHelpful(reviewId);
      setReviews((current) => current.map((review) => review.id === reviewId ? { ...review, helpfulCount: result.helpfulCount, userVoted: result.userVoted } : review));
    } catch (voteFailure) {
      setVoteError(voteFailure instanceof Error ? voteFailure.message : 'No se pudo guardar tu voto.');
    } finally { setVotingId(null); }
  }

  return (
    <main className="min-h-screen bg-field pb-16">
      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
          <Link to={`/empresas/${company.slug}`} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2 hover:text-green-700">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Perfil de {company.name}
          </Link>
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-green-700">Opiniones de empleados</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Reseñas de {company.name}</h1>
              <p className="mt-2 text-sm text-ink-2">Solo mostramos reseñas aprobadas.</p>
            </div>
            <Link to={`/empresas/${company.slug}/resenas/nueva`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink">
              <MessageSquareText className="h-4 w-4" aria-hidden="true" /> Escribir una reseña
            </Link>
          </div>
          <div className="mt-6 inline-flex items-center gap-2 rounded-lg bg-field px-4 py-3">
            <Rating value={averageRating} />
            <span className="text-sm text-ink-2">Promedio general de {company.counts.reviews.toLocaleString('es-MX')} reseñas</span>
          </div>
          <p className="mt-2 text-sm text-ink-2">Mostrando las {reviews.length} reseñas aprobadas más recientes.</p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pt-7 sm:px-6 sm:pt-9" aria-label="Reseñas aprobadas">
        {voteError && <p className="mb-4 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700" role="alert">{voteError}</p>}
        {reviews.length === 0 ? (
          <div className="rounded-xl border border-line bg-white px-6 py-12 text-center">
            <h2 className="text-xl font-bold text-ink">Aún no hay reseñas aprobadas</h2>
            <p className="mt-2 text-sm text-ink-2">Las nuevas aportaciones se revisan antes de aparecer aquí.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((review) => {
              return (
                <article key={review.id} className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Rating value={review.rating} />
                      <h2 className="mt-2 text-lg font-bold text-ink">{review.title}</h2>
                      <p className="mt-1 text-sm text-ink-2">{review.jobTitle} · {review.location} · {review.employmentStatus === 'current' ? 'Empleado/a actual' : 'Ex empleado/a'}</p>
                    </div>
                    <time className="text-sm text-ink-3" dateTime={review.createdAt}>
                      {new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${review.createdAt}T00:00:00Z`))}
                    </time>
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div><h3 className="text-sm font-bold text-ink">Lo mejor</h3><p className="mt-1 text-sm leading-6 text-ink-2">{review.pros}</p></div>
                    <div><h3 className="text-sm font-bold text-ink">Por mejorar</h3><p className="mt-1 text-sm leading-6 text-ink-2">{review.cons}</p></div>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm text-ink-2">
                    <span>{review.recommends ? 'Recomienda trabajar aquí' : 'No recomienda trabajar aquí'}</span>
                    {account ? <button type="button" disabled={votingId === review.id} aria-pressed={review.userVoted} onClick={() => { void toggleHelpful(review.id); }} className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60 ${review.userVoted ? 'bg-mint-50 text-green-800' : 'text-ink-2 hover:bg-field'}`}>
                      <ThumbsUp className="h-4 w-4" aria-hidden="true" /> {review.userVoted ? 'Te fue útil' : 'Útil'} · {review.helpfulCount}
                    </button> : <Link to="/acceso" className="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-ink-2 hover:bg-field"><ThumbsUp className="h-4 w-4" aria-hidden="true" />Útil · {review.helpfulCount} (inicia sesión)</Link>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export function ReviewFormPage() {
  const { slug } = useParams<{ slug: string }>();
  const { account, loading: authLoading } = useAuth();
  const [company, setCompany] = useState<Company | null>(null);
  const [companyLoading, setCompanyLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!slug) {
        setCompanyLoading(false);
        return;
      }
      try {
        const result = await getCompany(slug);
        if (active) setCompany(result);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'No pudimos consultar esa empresa.');
      } finally {
        if (active) setCompanyLoading(false);
      }
    });
    return () => { active = false; };
  }, [slug]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!company || !account) return;
    const form = new FormData(event.currentTarget);
    setError('');
    setSubmitting(true);
    try {
      await reviewsApi.create({
        companyId: company.id,
        rating,
        title: String(form.get('title') ?? '').trim(),
        jobTitle: String(form.get('jobTitle') ?? '').trim(),
        location: String(form.get('location') ?? '').trim(),
        employmentStatus: String(form.get('employmentStatus') ?? 'current') as 'current' | 'former',
        pros: String(form.get('pros') ?? '').trim(),
        cons: String(form.get('cons') ?? '').trim(),
        recommends: form.get('recommends') === 'on',
        approvesCeo: form.get('approvesCeo') === 'on',
        outlook: String(form.get('outlook') ?? 'neutral') as 'positive' | 'neutral' | 'negative',
      });
      setSubmitted(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'No se pudo enviar la reseña. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  }

  if (companyLoading || authLoading) {
    return <main className="min-h-[60vh] bg-field px-4 py-12 text-center text-sm text-ink-2" role="status">Cargando formulario…</main>;
  }

  if (!company) {
    return <main className="min-h-[60vh] bg-field px-4 py-12 text-center"><h1 className="text-2xl font-bold text-ink">No encontramos esa empresa</h1>{error && <p className="mt-2 text-sm text-ink-2" role="alert">{error}</p>}<Link to="/empresas" className="mt-4 inline-flex min-h-10 items-center font-semibold text-green-700 hover:underline">Volver a empresas</Link></main>;
  }

  if (submitted) {
    return (
      <main className="min-h-[65vh] bg-field px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-xl rounded-xl border border-line bg-white p-7 text-center shadow-card sm:p-9">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint-50 text-xl font-bold text-green-700" aria-hidden="true">✓</div>
          <h1 className="mt-4 text-2xl font-bold text-ink">Reseña enviada a revisión</h1>
          <p className="mt-2 text-sm leading-6 text-ink-2">La verás en “Mis reseñas”. Solo aparecerá públicamente si se aprueba.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/mis-resenas" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 font-semibold text-white hover:bg-ink">Ver mis reseñas</Link>
            <Link to={`/empresas/${company.slug}/resenas`} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line-strong px-5 font-semibold text-ink hover:bg-field">Volver a la empresa</Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-field px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-2xl">
        <Link to={`/empresas/${company.slug}/resenas`} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2 hover:text-green-700"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Cancelar y volver</Link>
        <section className="mt-4 rounded-xl border border-line bg-white p-6 shadow-card sm:p-8">
          <p className="text-sm font-semibold text-green-700">Comparte tu experiencia</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">Escribir una reseña sobre {company.name}</h1>
          {!account ? (
            <div className="mt-5 rounded-lg bg-field p-4">
              <p className="text-sm leading-6 text-ink-2">Inicia sesión para enviar una reseña. Tu nombre y correo no se mostrarán en la página pública.</p>
              <Link to="/acceso" className="mt-3 inline-flex min-h-10 items-center rounded-lg bg-black px-4 text-sm font-semibold text-white">Iniciar sesión</Link>
            </div>
          ) : (
            <>
              <p className="mt-2 rounded-lg bg-amber-50 p-4 text-sm leading-6 text-amber-950">Jobly es un prototipo académico. Para probar el formulario, usa datos ficticios; no incluyas nombres, teléfonos, correos ni detalles que identifiquen a una persona. Las reseñas quedan pendientes de revisión y no se publican automáticamente.</p>
              <form className="mt-6 space-y-5" onSubmit={(event) => { void handleSubmit(event); }}>
                <fieldset>
                  <legend className="text-sm font-semibold text-ink">Calificación general</legend>
                  <div className="mt-2 flex gap-1" role="group" aria-label="Calificación general">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button key={value} type="button" aria-pressed={rating === value} aria-label={`${value} de 5 estrellas`} onClick={() => setRating(value)} className="rounded p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-green-700">
                        <Star className={`h-7 w-7 ${rating >= value ? 'fill-green-500 text-green-500' : 'text-ink-4'}`} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="block text-sm font-semibold text-ink">Título de la reseña
                  <input name="title" required maxLength={180} placeholder="Resume tu experiencia" className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-ink">Puesto
                    <input name="jobTitle" required maxLength={150} className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
                  </label>
                  <label className="block text-sm font-semibold text-ink">Ciudad, estado o remoto
                    <input name="location" required maxLength={120} placeholder="Sin dirección exacta" className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
                  </label>
                </div>
                <label className="block text-sm font-semibold text-ink">Situación laboral
                  <select name="employmentStatus" className="mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15">
                    <option value="current">Trabajo actualmente aquí</option>
                    <option value="former">Trabajé anteriormente aquí</option>
                  </select>
                </label>
                <label className="block text-sm font-semibold text-ink">Lo mejor del trabajo
                  <textarea name="pros" required maxLength={3000} rows={4} className="mt-1.5 w-full rounded-lg border border-line-strong p-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
                </label>
                <label className="block text-sm font-semibold text-ink">Qué podría mejorar
                  <textarea name="cons" required maxLength={3000} rows={4} className="mt-1.5 w-full rounded-lg border border-line-strong p-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
                </label>
                <label className="flex items-start gap-2.5 text-sm text-ink-2"><input type="checkbox" name="recommends" className="mt-1 h-4 w-4 accent-green-700" /> Recomendaría trabajar en esta empresa.</label>
                <label className="flex items-start gap-2.5 text-sm text-ink-2"><input type="checkbox" name="approvesCeo" className="mt-1 h-4 w-4 accent-green-700" /> Apruebo a la dirección ejecutiva.</label>
                <label className="block text-sm font-semibold text-ink">Perspectiva de la empresa
                  <select name="outlook" defaultValue="neutral" className="mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15">
                    <option value="positive">Positiva</option><option value="neutral">Neutral</option><option value="negative">Negativa</option>
                  </select>
                </label>
                {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
                <button type="submit" disabled={rating === 0 || submitting} className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-black px-5 font-semibold text-white hover:bg-ink disabled:cursor-not-allowed disabled:bg-ink-4">{submitting ? 'Enviando…' : 'Enviar a revisión'}</button>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
