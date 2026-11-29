import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, BriefcaseBusiness } from 'lucide-react';

export function AlertsPage() {
  const [active, setActive] = useState(false);
  return (
    <main className="min-h-[65vh] bg-field px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold text-green-700">Mantente al día</p>
        <h1 className="mt-1 text-3xl font-bold text-ink">Alertas de empleo</h1>
        <p className="mt-2 text-sm text-ink-2">Administra avisos de nuevas vacantes que coincidan con tus intereses.</p>
        <section className="mt-6 rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-mint-50 text-green-700"><BellRing className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold text-ink">Nuevas oportunidades de empleo</h2>
              <p className="mt-1 text-sm text-ink-2">Recibe avisos de vacantes recientes según la búsqueda que elijas.</p>
              <button type="button" aria-pressed={active} onClick={() => setActive((value) => !value)} className={`mt-4 inline-flex min-h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold ${active ? 'border border-line-strong bg-white text-ink' : 'bg-black text-white hover:bg-ink'}`}>
                {active ? 'Desactivar alerta de demostración' : 'Activar alerta de demostración'}
              </button>
              {active && <p role="status" className="mt-3 text-sm text-green-700">Alerta activada en esta pantalla. No se enviarán notificaciones.</p>}
            </div>
          </div>
        </section>
        <Link to="/empleos" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-green-700 hover:underline"><BriefcaseBusiness className="h-4 w-4" /> Explorar vacantes</Link>
        <p className="mt-6 text-xs text-ink-3">Esta función es una demostración local y no envía avisos ni guarda preferencias.</p>
      </div>
    </main>
  );
}
