import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageSquareText, Star } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { reviewsApi, type ReviewView } from '../services/reviewsApi';
import type { ModerationStatus } from '../types/jobly';

const STATUS_LABEL: Record<ModerationStatus, string> = {
  pending: 'En revisión',
  approved: 'Aprobada',
  rejected: 'No aprobada',
};

export function MyReviewsPage() {
  const { account, loading: authLoading } = useAuth();
  const [reviews, setReviews] = useState<ReviewView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!account) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const page = await reviewsApi.mine();
        if (active) setReviews(page.items);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar tus reseñas.');
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => { active = false; };
  }, [account, authLoading, retryKey]);

  if (authLoading || loading) {
    return <main className="min-h-[calc(100vh-7rem)] bg-field px-4 py-10 text-center text-sm text-ink-2" role="status">Cargando tus reseñas…</main>;
  }

  return (
    <main className="min-h-[calc(100vh-7rem)] bg-field px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6">
          <p className="text-sm font-semibold text-green-700">Tu actividad</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Mis reseñas</h1>
          <p className="mt-2 text-sm leading-6 text-ink-2">Tus reseñas se mantienen privadas mientras están en revisión.</p>
        </header>

        {!account ? (
          <section className="rounded-xl border border-line bg-white p-8 text-center shadow-xs">
            <h2 className="text-xl font-bold text-ink">Inicia sesión para consultar esta sección</h2>
            <Link to="/acceso" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white">Iniciar sesión</Link>
          </section>
        ) : error ? (
          <section className="rounded-xl border border-line bg-white p-8 text-center shadow-xs">
            <p className="text-sm text-red-700" role="alert">{error}</p>
            <button type="button" onClick={() => setRetryKey((key) => key + 1)} className="mt-4 font-semibold text-green-700 underline">Reintentar</button>
          </section>
        ) : reviews.length === 0 ? (
          <section className="rounded-xl border border-line bg-white p-8 text-center shadow-xs sm:p-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mint-50 text-green-700"><MessageSquareText className="h-6 w-6" aria-hidden="true" /></div>
            <h2 className="mt-4 text-xl font-bold text-ink">Todavía no has enviado reseñas</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-ink-2">Cuando envíes una, aparecerá aquí con su estado de revisión. Las reseñas aprobadas podrán mostrarse públicamente sin asociarse a tu nombre.</p>
            <Link to="/empresas" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong px-5 text-sm font-semibold text-ink transition-colors hover:bg-field">Explorar empresas <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </section>
        ) : (
          <div className="space-y-4">
            {reviews.map((review) => (
              <article key={review.id} className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-ink-2">{review.companyName}</p>
                    <h2 className="mt-1 text-lg font-bold text-ink">{review.title}</h2>
                    <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-ink"><Star className="h-4 w-4 fill-green-500 text-green-500" aria-hidden="true" /> {review.rating} / 5</p>
                  </div>
                  <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${review.moderationStatus === 'approved' ? 'bg-mint-50 text-green-700' : review.moderationStatus === 'rejected' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-900'}`}>{STATUS_LABEL[review.moderationStatus]}</span>
                </div>
                <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                  <div><h3 className="font-semibold text-ink">Lo mejor</h3><p className="mt-1 leading-6 text-ink-2">{review.pros}</p></div>
                  <div><h3 className="font-semibold text-ink">Por mejorar</h3><p className="mt-1 leading-6 text-ink-2">{review.cons}</p></div>
                </div>
                <p className="mt-4 border-t border-line pt-3 text-xs leading-5 text-ink-3">
                  {review.moderationStatus === 'pending' ? 'Solo tú puedes verla mientras se revisa.' : review.moderationStatus === 'approved' ? 'Tu reseña aprobada se muestra de forma anónima.' : 'No se muestra públicamente.'}
                </p>
                {review.moderationStatus === 'approved' && review.companySlug && <Link to={`/empresas/${review.companySlug}/resenas`} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-green-700 hover:underline">Ver reseñas públicas <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
