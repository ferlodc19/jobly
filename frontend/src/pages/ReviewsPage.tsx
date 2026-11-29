import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MessageSquareText, Star, ThumbsUp } from 'lucide-react';
import { MOCK_REVIEWS } from '../data/mockInsights';
import { MOCK_COMPANIES } from '../services/mockData';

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
  const company = MOCK_COMPANIES.find((item) => item.slug === slug);
  const [helpfulIds, setHelpfulIds] = useState<string[]>([]);

  if (!company) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-field px-4 py-12">
        <section className="max-w-md rounded-xl border border-line bg-white p-8 text-center">
          <h1 className="text-2xl font-bold text-ink">No encontramos esa empresa</h1>
          <Link to="/empresas" className="mt-5 inline-flex min-h-10 items-center gap-2 font-semibold text-green-700 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Volver a empresas
          </Link>
        </section>
      </main>
    );
  }

  const reviews = MOCK_REVIEWS.filter(
    (review) => review.companyId === company.id && review.moderationStatus === 'approved'
  );
  const averageRating = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : 0;

  function toggleHelpful(reviewId: string) {
    setHelpfulIds((current) =>
      current.includes(reviewId)
        ? current.filter((id) => id !== reviewId)
        : [...current, reviewId]
    );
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
              <p className="mt-2 text-sm text-ink-2">Experiencias de muestra para explorar la sección.</p>
            </div>
            <Link to={`/empresas/${company.slug}/resenas/nueva`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink">
              <MessageSquareText className="h-4 w-4" aria-hidden="true" /> Escribir una reseña
            </Link>
          </div>
          <div className="mt-6 inline-flex items-center gap-2 rounded-lg bg-field px-4 py-3">
            <Rating value={averageRating} />
            <span className="text-sm text-ink-2">Promedio de {reviews.length} reseñas de muestra</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pt-7 sm:px-6 sm:pt-9" aria-label="Reseñas">
        {reviews.length === 0 ? (
          <div className="rounded-xl border border-line bg-white px-6 py-12 text-center">
            <h2 className="text-xl font-bold text-ink">Aún no hay reseñas de muestra</h2>
            <p className="mt-2 text-sm text-ink-2">Puedes explorar otros perfiles o abrir el formulario de demostración.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((review) => {
              const isHelpful = helpfulIds.includes(review.id);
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
                    <div>
                      <h3 className="text-sm font-bold text-ink">Lo mejor</h3>
                      <p className="mt-1 text-sm leading-6 text-ink-2">{review.pros}</p>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-ink">Por mejorar</h3>
                      <p className="mt-1 text-sm leading-6 text-ink-2">{review.cons}</p>
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm text-ink-2">
                    <span>{review.recommends ? 'Recomienda trabajar aquí' : 'No recomienda trabajar aquí'}</span>
                    <button type="button" onClick={() => toggleHelpful(review.id)} aria-pressed={isHelpful} className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 font-semibold transition-colors ${isHelpful ? 'border-green-700 bg-mint-50 text-green-700' : 'border-line-strong text-ink hover:bg-field'}`}>
                      <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                      {isHelpful ? 'Te resultó útil' : '¿Te resultó útil?'} · {review.helpfulCount + (isHelpful ? 1 : 0)}
                    </button>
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
  const company = MOCK_COMPANIES.find((item) => item.slug === slug);
  const [rating, setRating] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  if (!company) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-field px-4 py-12">
        <section className="rounded-xl border border-line bg-white p-8 text-center">
          <h1 className="text-2xl font-bold text-ink">No encontramos esa empresa</h1>
          <Link to="/empresas" className="mt-4 inline-flex min-h-10 items-center font-semibold text-green-700 hover:underline">Volver a empresas</Link>
        </section>
      </main>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <main className="min-h-[65vh] bg-field px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-xl rounded-xl border border-line bg-white p-7 text-center shadow-card sm:p-9">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint-50 text-xl font-bold text-green-700" aria-hidden="true">✓</div>
          <h1 className="mt-4 text-2xl font-bold text-ink">Gracias por compartir tu experiencia</h1>
          <p className="mt-2 text-sm leading-6 text-ink-2">Este formulario es una demostración. La reseña no se envió ni se guardó.</p>
          <Link to={`/empresas/${company.slug}/resenas`} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 font-semibold text-white hover:bg-ink">Volver a las reseñas</Link>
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
          <p className="mt-2 text-sm text-ink-2">No incluyas nombres ni datos personales de otras personas. La información ingresada no se enviará.</p>

          <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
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
              <input name="title" required maxLength={120} placeholder="Resume tu experiencia" className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-ink">Puesto
                <input name="jobTitle" required maxLength={100} className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
              </label>
              <label className="block text-sm font-semibold text-ink">Ubicación
                <input name="location" required maxLength={100} className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
              </label>
            </div>
            <label className="block text-sm font-semibold text-ink">Situación laboral
              <select name="employmentStatus" className="mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15">
                <option value="current">Trabajo actualmente aquí</option>
                <option value="former">Trabajé anteriormente aquí</option>
              </select>
            </label>
            <label className="block text-sm font-semibold text-ink">Lo mejor del trabajo
              <textarea name="pros" required maxLength={1200} rows={4} className="mt-1.5 w-full rounded-lg border border-line-strong p-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
            </label>
            <label className="block text-sm font-semibold text-ink">Qué podría mejorar
              <textarea name="cons" required maxLength={1200} rows={4} className="mt-1.5 w-full rounded-lg border border-line-strong p-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15" />
            </label>
            <label className="flex items-start gap-2.5 text-sm text-ink-2">
              <input type="checkbox" name="recommends" className="mt-1 h-4 w-4 accent-green-700" /> Recomendaría trabajar en esta empresa.
            </label>
            <button type="submit" disabled={rating === 0} className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-black px-5 font-semibold text-white hover:bg-ink disabled:cursor-not-allowed disabled:bg-ink-4">Enviar reseña de demostración</button>
          </form>
        </section>
      </div>
    </main>
  );
}
