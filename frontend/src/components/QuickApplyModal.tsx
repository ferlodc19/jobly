import { useState, type FormEvent } from 'react';
import { BriefcaseBusiness, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { JobWithCompanyMeta } from '../types/jobly';
import type { ApplicationInput } from '../services/applicationsApi';
import type { CvProfile } from '../services/cvApi';

interface QuickApplyModalProps {
  job: JobWithCompanyMeta;
  cv: CvProfile | null;
  email: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (input: ApplicationInput) => Promise<void>;
}

export function QuickApplyModal({ job, cv, email, submitting, onClose, onSubmit }: QuickApplyModalProps) {
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError('');
    try {
      await onSubmit({
        phone: String(data.get('phone') ?? '').trim(),
        coverLetter: String(data.get('coverLetter') ?? '').trim() || undefined,
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'No se pudo registrar la postulación. Intenta de nuevo.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-5"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-apply-title"
        className="max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-card sm:rounded-2xl sm:p-7"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-green-700">
              <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" /> Postulación en Jobly
            </p>
            <h2 id="quick-apply-title" className="mt-2 text-[22px] font-bold leading-tight text-ink">{job.title}</h2>
            <p className="mt-1 text-sm text-ink-2">{job.companyName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar formulario de postulación"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-field disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        {!cv ? (
          <div className="mt-5 rounded-xl border border-line bg-field p-5">
            <h3 className="font-semibold text-ink">Primero crea tu CV</h3>
            <p className="mt-2 text-sm leading-6 text-ink-2">Guarda tu perfil profesional para poder reutilizarlo. Al terminar, vuelve a la vacante para continuar con la candidatura.</p>
            <Link to="/perfil" onClick={onClose} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white">Crear mi CV</Link>
          </div>
        ) : (
          <>
            <p className="mt-3 text-sm leading-5 text-ink-2">Revisa el CV guardado y el correo de contacto que se asociarán a esta candidatura.</p>
            <div className="mt-4 rounded-xl border border-line bg-field p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-ink-3">CV seleccionado</p><p className="mt-1 font-semibold text-ink">{cv.title}</p></div>
                <Link to="/perfil" onClick={onClose} className="text-sm font-semibold text-green-700 underline">Editar CV</Link>
              </div>
              <p className="mt-2 line-clamp-3 text-sm leading-5 text-ink-2">{cv.summary}</p>
              {cv.skills.length > 0 && <p className="mt-2 text-xs text-ink-2">Habilidades: {cv.skills.slice(0, 6).join(' · ')}</p>}
              <p className="mt-3 border-t border-line pt-3 text-sm text-ink-2">Se guardará una copia de esta versión en tu postulación.</p>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleSubmit} aria-busy={submitting}>
              <label className="block text-sm font-semibold text-ink" htmlFor="application-email">
                Correo de contacto
                <input id="application-email" value={email} readOnly type="email" className="mt-1.5 h-11 w-full rounded-lg border border-line bg-field px-3.5 text-sm font-normal text-ink-2" />
              </label>
              <label className="block text-sm font-semibold text-ink" htmlFor="application-phone">
                Teléfono <span className="font-normal text-ink-3">(opcional)</span>
                <input
                  id="application-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  maxLength={25}
                  defaultValue={cv.phone ?? ''}
                  placeholder="Ej. +52 55 1234 5678"
                  className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3.5 text-sm font-normal text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15"
                />
              </label>
              <label className="block text-sm font-semibold text-ink" htmlFor="application-cover-letter">
                Carta de presentación <span className="font-normal text-ink-3">(opcional)</span>
                <textarea
                  id="application-cover-letter"
                  name="coverLetter"
                  rows={4}
                  maxLength={3000}
                  placeholder="Cuéntale a la empresa por qué te interesa esta oportunidad."
                  className="mt-1.5 w-full resize-y rounded-lg border border-line-strong px-3.5 py-3 text-sm font-normal leading-5 text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15"
                />
              </label>

              <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm leading-5 text-amber-900">Jobly registrará la candidatura, pero todavía no la entrega a la empresa. Este es un prototipo: usa datos ficticios mientras se desarrolla.</p>
              {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-5 text-red-700" role="alert">{error}</p>}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button type="button" onClick={onClose} disabled={submitting} className="inline-flex h-11 items-center justify-center rounded-lg border border-line-strong px-5 text-sm font-semibold text-ink transition-colors hover:bg-field disabled:opacity-50">Cancelar</button>
                <button type="submit" disabled={submitting} className="inline-flex h-11 items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white transition-colors hover:bg-ink disabled:cursor-wait disabled:opacity-70">{submitting ? 'Registrando…' : 'Registrar candidatura'}</button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
