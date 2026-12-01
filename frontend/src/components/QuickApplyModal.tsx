import { useState, type FormEvent } from 'react';
import { BriefcaseBusiness, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { JobWithCompanyMeta } from '../types/jobly';
import type { ApplicationInput } from '../services/applicationsApi';
import type { CvProfile } from '../services/cvApi';
import { ApiError } from '../services/apiClient';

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
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [attachCv, setAttachCv] = useState(Boolean(cv));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError('');
    setFieldErrors({});
    const phone = String(data.get('phone') ?? '').trim();
    const coverLetter = String(data.get('coverLetter') ?? '').trim();
    const nextFieldErrors: Record<string, string> = {};
    if (phone) {
      const digits = phone.replace(/\D/g, '');
      if (phone.length > 32 || digits.length < 10 || digits.length > 15 || !/^[0-9+() .-]+$/.test(phone)) {
        nextFieldErrors.phone = 'Escribe un teléfono válido con entre 10 y 15 dígitos.';
      }
    }
    if (coverLetter.length > 3000) nextFieldErrors.coverLetter = 'La carta no puede superar 3000 caracteres.';
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }
    try {
      await onSubmit({
        attachProfileCv: attachCv,
        phone,
        coverLetter: coverLetter || undefined,
      });
    } catch (submitError) {
      if (submitError instanceof ApiError && submitError.fieldErrors) {
        setFieldErrors(submitError.fieldErrors);
        setError(submitError.message);
      } else {
        setError(submitError instanceof Error ? submitError.message : 'No se pudo registrar la postulación. Intenta de nuevo.');
      }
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

        <>
            <p className="mt-3 text-sm leading-5 text-ink-2">El correo de tu cuenta será el medio de contacto principal. Puedes adjuntar una copia de tu CV guardado.</p>
            <div className="mt-4 rounded-xl border border-line bg-field p-4">
              {cv ? <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-ink-3">CV seleccionado</p><p className="mt-1 font-semibold text-ink">{cv.title}</p></div>
                <Link to="/perfil" onClick={onClose} className="text-sm font-semibold text-green-700 underline">Editar CV</Link>
              </div>
              {cv.summary && <p className="mt-2 line-clamp-3 text-sm leading-5 text-ink-2">{cv.summary}</p>}
              {cv.skills.length > 0 && <p className="mt-2 text-xs text-ink-2">Habilidades: {cv.skills.slice(0, 6).join(' · ')}</p>}
              <label className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-sm text-ink">
                <input type="checkbox" checked={attachCv} onChange={(event) => setAttachCv(event.target.checked)} className="mt-0.5 h-4 w-4 accent-green-700" />
                <span>Adjuntar este CV. Se guardará una copia de esta versión en tu postulación.</span>
              </label>
              </> : <>
                <p className="font-semibold text-ink">Aún no tienes un CV guardado</p>
                <p className="mt-1 text-sm leading-5 text-ink-2">Puedes postularte sin CV o crear uno para compartir tu experiencia con esta empresa.</p>
                <Link to="/perfil" onClick={onClose} className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-green-700 underline">Crear mi CV en Perfil</Link>
              </>}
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
                  maxLength={32}
                  defaultValue={cv?.phone ?? ''}
                  placeholder="Opcional; usa un dato ficticio en pruebas"
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? 'application-phone-error' : undefined}
                  onChange={() => setFieldErrors((current) => ({ ...current, phone: '' }))}
                  className="mt-1.5 h-11 w-full rounded-lg border border-line-strong px-3.5 text-sm font-normal text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15"
                />
                {fieldErrors.phone && <span id="application-phone-error" className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.phone}</span>}
              </label>
              <label className="block text-sm font-semibold text-ink" htmlFor="application-cover-letter">
                Carta de presentación <span className="font-normal text-ink-3">(opcional)</span>
                <textarea
                  id="application-cover-letter"
                  name="coverLetter"
                  rows={4}
                  maxLength={3000}
                  placeholder="Cuéntale a la empresa por qué te interesa esta oportunidad."
                  aria-invalid={Boolean(fieldErrors.coverLetter)}
                  aria-describedby={fieldErrors.coverLetter ? 'application-cover-letter-error' : undefined}
                  onChange={() => setFieldErrors((current) => ({ ...current, coverLetter: '' }))}
                  className="mt-1.5 w-full resize-y rounded-lg border border-line-strong px-3.5 py-3 text-sm font-normal leading-5 text-ink outline-none transition-colors placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15"
                />
                {fieldErrors.coverLetter && <span id="application-cover-letter-error" className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.coverLetter}</span>}
              </label>

              <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm leading-5 text-amber-900">Esta postulación se guardará en el prototipo académico. Usa únicamente datos ficticios.</p>
              {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-5 text-red-700" role="alert">{error}</p>}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button type="button" onClick={onClose} disabled={submitting} className="inline-flex h-11 items-center justify-center rounded-lg border border-line-strong px-5 text-sm font-semibold text-ink transition-colors hover:bg-field disabled:opacity-50">Cancelar</button>
                <button type="submit" disabled={submitting} className="inline-flex h-11 items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white transition-colors hover:bg-ink disabled:cursor-wait disabled:opacity-70">{submitting ? 'Registrando…' : 'Registrar candidatura'}</button>
              </div>
            </form>
        </>
      </section>
    </div>
  );
}
