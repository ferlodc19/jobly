import { Link } from 'react-router-dom';
import { ArrowLeft, BriefcaseBusiness, Building2, SearchX } from 'lucide-react';

export function NotFoundPage() {
  return (
    <main className="grid min-h-[65vh] place-items-center bg-field px-4 py-12 sm:px-6">
      <section className="w-full max-w-xl rounded-xl border border-line bg-white p-7 text-center shadow-xs sm:p-10">
        <SearchX className="mx-auto h-10 w-10 text-green-700" aria-hidden="true" />
        <p className="mt-4 text-sm font-semibold text-green-700">Error 404</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">No encontramos esta página</h1>
        <p className="mt-3 text-sm leading-6 text-ink-2">Puede que el enlace haya cambiado o que la dirección esté incompleta.</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink"><ArrowLeft className="h-4 w-4" /> Ir al inicio</Link>
          <Link to="/empleos" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line-strong px-5 text-sm font-semibold text-ink hover:bg-field"><BriefcaseBusiness className="h-4 w-4" /> Explorar empleos</Link>
          <Link to="/empresas" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line-strong px-5 text-sm font-semibold text-ink hover:bg-field"><Building2 className="h-4 w-4" /> Empresas</Link>
        </div>
      </section>
    </main>
  );
}
