import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { ApiError } from '../services/apiClient';
import { cvApi, type CvEducation, type CvExperience, type CvProfileInput } from '../services/cvApi';

const EMPTY_CV: CvProfileInput = {
  title: '',
  summary: '',
  location: null,
  phone: null,
  skills: [],
  experience: [],
  education: [],
};

const inputClass = 'mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const textareaClass = 'mt-1.5 w-full resize-y rounded-lg border border-line-strong bg-white px-3.5 py-3 text-sm leading-5 text-ink outline-none placeholder:text-ink-3 focus:border-green-700 focus:ring-2 focus:ring-green-700/15';

export function ProfilePage() {
  const { account, loading: authLoading, updateAccount } = useAuth();
  const [profile, setProfile] = useState<CvProfileInput>(EMPTY_CV);
  const [accountName, setAccountName] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [profileOwnerId, setProfileOwnerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saveSuccessOpen, setSaveSuccessOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [accountFieldErrors, setAccountFieldErrors] = useState<Record<string, string>>({});
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [accountNotice, setAccountNotice] = useState('');

  useEffect(() => {
    if (!account) return;
    setAccountName(account.name);
    setAccountEmail(account.email);
  }, [account]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!account) {
        if (active) setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const savedProfile = await cvApi.get();
        if (!active) return;
        const nextProfile = savedProfile ?? EMPTY_CV;
        setProfile({
          title: nextProfile.title,
          summary: nextProfile.summary,
          location: nextProfile.location,
          phone: nextProfile.phone,
          skills: nextProfile.skills,
          experience: nextProfile.experience,
          education: nextProfile.education,
        });
        setSkillsText(nextProfile.skills.join(', '));
        setProfileOwnerId(account.id);
        setError('');
      } catch (loadError) {
        if (active) {
          setProfile(EMPTY_CV);
          setSkillsText('');
          setProfileOwnerId(account.id);
          setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar tu CV.');
        }
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => { active = false; };
  }, [account, authLoading]);

  function updateExperience(index: number, changes: Partial<CvExperience>) {
    setProfile((current) => ({
      ...current,
      experience: current.experience.map((item, itemIndex) => itemIndex === index ? { ...item, ...changes } : item),
    }));
  }

  function updateEducation(index: number, changes: Partial<CvEducation>) {
    setProfile((current) => ({
      ...current,
      education: current.education.map((item, itemIndex) => itemIndex === index ? { ...item, ...changes } : item),
    }));
  }

  async function handleAccountSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!account) return;

    const name = accountName.trim();
    const email = accountEmail.trim().toLowerCase();
    const errors: Record<string, string> = {};
    if (!name || name.length > 150) errors.name = 'Escribe un nombre de hasta 150 caracteres.';
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      errors.email = 'Escribe un correo electrónico válido.';
    }
    if (Object.keys(errors).length > 0) {
      setAccountFieldErrors(errors);
      return;
    }

    setAccountSaving(true);
    setAccountError('');
    setAccountNotice('');
    setAccountFieldErrors({});
    try {
      const updated = await updateAccount({ name, email });
      setAccountName(updated.name);
      setAccountEmail(updated.email);
      setAccountNotice('Tu información de cuenta se actualizó correctamente.');
    } catch (saveError) {
      if (saveError instanceof ApiError && saveError.fieldErrors) setAccountFieldErrors(saveError.fieldErrors);
      setAccountError(saveError instanceof Error ? saveError.message : 'No se pudo actualizar tu cuenta. Intenta de nuevo.');
    } finally {
      setAccountSaving(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!account) return;
    const accountId = account.id;
    setSaving(true);
    setError('');
    setSaveSuccessOpen(false);
    setFieldErrors({});
    const input: CvProfileInput = {
      ...profile,
      location: profile.location?.trim() || null,
      phone: profile.phone?.trim() || null,
      skills: skillsText.split(/[\n,]/).map((skill) => skill.trim()).filter(Boolean),
      experience: profile.experience.map((item) => ({ ...item, location: item.location?.trim() || null, end: item.current ? null : item.end?.trim() || null, description: item.description?.trim() || null })),
      education: profile.education.map((item) => ({ ...item, end: item.end?.trim() || null, description: item.description?.trim() || null })),
    };
    const clientErrors: Record<string, string> = {};
    if (!input.title.trim()) clientErrors.title = 'Escribe un titular profesional.';
    if (input.title.trim().length > 160) clientErrors.title = 'Usa hasta 160 caracteres.';
    if ((input.summary ?? '').length > 2000) clientErrors.summary = 'Usa hasta 2000 caracteres.';
    if ((input.location ?? '').length > 120) clientErrors.location = 'Usa hasta 120 caracteres.';
    if ((input.phone ?? '').length > 32) clientErrors.phone = 'Usa hasta 32 caracteres.';
    const phoneDigits = input.phone?.replace(/\D/g, '') ?? '';
    if (input.phone && (!/^[0-9+() .-]+$/.test(input.phone) || phoneDigits.length < 10 || phoneDigits.length > 15)) clientErrors.phone = 'Ingresa un teléfono de prueba con entre 10 y 15 dígitos.';
    if (input.skills.length > 30) clientErrors.skills = 'Agrega hasta 30 habilidades.';
    if (input.experience.length > 10) clientErrors.experience = 'Agrega hasta 10 experiencias.';
    if (input.education.length > 10) clientErrors.education = 'Agrega hasta 10 estudios.';
    if (Object.keys(clientErrors).length) {
      setFieldErrors(clientErrors);
      setSaving(false);
      return;
    }
    try {
      const saved = await cvApi.save(input);
      setProfile({
        title: saved.title,
        summary: saved.summary,
        location: saved.location,
        phone: saved.phone,
        skills: saved.skills,
        experience: saved.experience,
        education: saved.education,
      });
      setSkillsText(saved.skills.join(', '));
      setProfileOwnerId(accountId);
      setSaveSuccessOpen(true);
    } catch (saveError) {
      if (saveError instanceof ApiError && saveError.fieldErrors) setFieldErrors(saveError.fieldErrors);
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar tu CV. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  if (authLoading || loading || (account && profileOwnerId !== account.id)) {
    return <main className="min-h-[calc(100vh-7rem)] bg-field px-4 py-10 text-center text-sm text-ink-2" role="status">Cargando tu perfil…</main>;
  }

  if (!account) {
    return (
      <main className="min-h-[calc(100vh-7rem)] bg-field px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-xl rounded-xl border border-line bg-white p-8 text-center shadow-xs">
          <h1 className="text-2xl font-bold text-ink">Inicia sesión para crear tu CV</h1>
          <p className="mt-2 text-sm leading-6 text-ink-2">Tu perfil y tu CV se guardan de forma privada en tu cuenta de Jobly.</p>
          <Link to="/acceso" className="mt-6 inline-flex h-11 items-center rounded-lg bg-black px-6 text-sm font-semibold text-white">Iniciar sesión</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-7rem)] bg-field px-4 py-7 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <Link to="/" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2 hover:text-green-700">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Inicio
        </Link>
        <header className="mb-6 mt-3">
          <p className="text-sm font-semibold text-green-700">Tu cuenta</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Mi perfil y CV</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-2">Crea tu CV una vez y reutilízalo al postularte. Puedes editarlo cuando quieras; cada candidatura conservará la versión enviada. No incluyas domicilio, fecha de nacimiento, identificaciones ni datos sensibles.</p>
        </header>

        {accountError && <p className="mb-4 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm text-red-700" role="alert">{accountError}</p>}
        {accountNotice && <p className="mb-4 rounded-lg border border-green-200 bg-white px-4 py-3 text-sm text-green-800" role="status">{accountNotice}</p>}
        <form onSubmit={handleAccountSave} className="mb-5 rounded-xl border border-line bg-white p-5 shadow-xs sm:p-7" aria-busy={accountSaving}>
          <h2 className="text-xl font-bold text-ink">Información de cuenta</h2>
          <p className="mt-1 text-sm leading-5 text-ink-2">El correo también se usa para iniciar sesión; el cambio se aplicará de inmediato.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-ink" htmlFor="account-name">Nombre completo
              <input id="account-name" className={inputClass} value={accountName} onChange={(event) => { setAccountName(event.target.value); setAccountFieldErrors((current) => ({ ...current, name: '' })); }} autoComplete="name" maxLength={150} required aria-invalid={Boolean(accountFieldErrors.name)} aria-describedby={accountFieldErrors.name ? 'account-name-error' : undefined} />
              {accountFieldErrors.name && <span id="account-name-error" className="mt-1 block text-xs font-normal text-red-700">{accountFieldErrors.name}</span>}
            </label>
            <label className="block text-sm font-semibold text-ink" htmlFor="account-email">Correo de contacto
              <input id="account-email" className={inputClass} type="email" value={accountEmail} onChange={(event) => { setAccountEmail(event.target.value); setAccountFieldErrors((current) => ({ ...current, email: '' })); }} autoComplete="email" maxLength={254} required aria-invalid={Boolean(accountFieldErrors.email)} aria-describedby={accountFieldErrors.email ? 'account-email-error' : undefined} />
              {accountFieldErrors.email && <span id="account-email-error" className="mt-1 block text-xs font-normal text-red-700">{accountFieldErrors.email}</span>}
            </label>
          </div>
          <button type="submit" disabled={accountSaving} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white transition-colors hover:bg-ink disabled:cursor-wait disabled:opacity-60">{accountSaving ? 'Guardando…' : 'Guardar información'}</button>
        </form>

        {error && <p className="mb-5 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
        <form onSubmit={handleSave} className="space-y-5">
          <section className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-7">
            <h2 className="text-xl font-bold text-ink">Información principal</h2>
            <p className="mt-1 text-sm leading-5 text-ink-2">La ubicación (solo ciudad o estado) y el teléfono son opcionales. Si adjuntas tu CV a una postulación, esos datos también se compartirán con la empresa. Para pruebas académicas, usa información ficticia.</p>
            <label className="mt-4 block text-sm font-semibold text-ink" htmlFor="cv-title">Titular profesional
              <input id="cv-title" className={inputClass} value={profile.title} onChange={(event) => setProfile((current) => ({ ...current, title: event.target.value }))} maxLength={160} required placeholder="Ej. Diseñadora UX con experiencia en investigación" />
              {fieldErrors.title && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.title}</span>}
            </label>
            <label className="mt-4 block text-sm font-semibold text-ink" htmlFor="cv-summary">Resumen profesional
              <textarea id="cv-summary" className={textareaClass} value={profile.summary} onChange={(event) => setProfile((current) => ({ ...current, summary: event.target.value }))} maxLength={2000} rows={4} placeholder="Describe brevemente tu perfil, fortalezas y objetivos profesionales." />
              {fieldErrors.summary && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.summary}</span>}
            </label>
            <label className="mt-4 block text-sm font-semibold text-ink" htmlFor="cv-location">Ubicación <span className="font-normal text-ink-3">(opcional; ciudad o estado)</span>
              <input id="cv-location" className={inputClass} value={profile.location ?? ''} onChange={(event) => setProfile((current) => ({ ...current, location: event.target.value || null }))} maxLength={120} placeholder="Ej. Ciudad de México, CDMX" />
              {fieldErrors.location && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.location}</span>}
            </label>
            <label className="mt-4 block text-sm font-semibold text-ink" htmlFor="cv-phone">Teléfono <span className="font-normal text-ink-3">(opcional)</span>
              <input id="cv-phone" className={inputClass} type="tel" inputMode="tel" autoComplete="off" value={profile.phone ?? ''} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value || null }))} maxLength={32} placeholder="Dato ficticio opcional para pruebas" />
              {fieldErrors.phone && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.phone}</span>}
            </label>
            <label className="mt-4 block text-sm font-semibold text-ink" htmlFor="cv-skills">Habilidades
              <textarea id="cv-skills" className={textareaClass} value={skillsText} onChange={(event) => setSkillsText(event.target.value)} rows={2} placeholder="Separa tus habilidades con comas. Ej. JavaScript, Diseño de producto, Comunicación" />
              <span className="mt-1 block text-xs font-normal text-ink-3">Hasta 30 habilidades.</span>
              {fieldErrors.skills && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.skills}</span>}
            </label>
          </section>

          <section className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-xl font-bold text-ink">Experiencia</h2><p className="mt-1 text-sm text-ink-2">Puedes incluir prácticas, proyectos o empleos.</p></div>
              <button type="button" onClick={() => setProfile((current) => ({ ...current, experience: [...current.experience, { position: '', company: '', location: null, start: '', end: null, current: false, description: null }] }))} disabled={profile.experience.length >= 10} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm font-semibold text-ink hover:bg-field disabled:opacity-50"><Plus className="h-4 w-4" />Agregar</button>
            </div>
            {fieldErrors.experience && <p className="mb-3 text-sm text-red-700" role="alert">{fieldErrors.experience}</p>}
            {profile.experience.length === 0 ? <p className="mt-5 rounded-lg bg-field p-4 text-sm text-ink-2">Aún no agregas experiencia. Esta sección es opcional.</p> : (
              <div className="mt-5 space-y-4">
                {profile.experience.map((item, index) => (
                  <fieldset key={index} className="rounded-lg border border-line p-4">
                    <legend className="sr-only">Experiencia {index + 1}</legend>
                    <div className="mb-3 flex justify-end"><button type="button" aria-label={`Quitar experiencia ${index + 1}`} onClick={() => setProfile((current) => ({ ...current, experience: current.experience.filter((_, itemIndex) => itemIndex !== index) }))} className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" />Quitar</button></div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-semibold text-ink">Puesto<input className={inputClass} value={item.position} onChange={(event) => updateExperience(index, { position: event.target.value })} required maxLength={120} /></label>
                      <label className="text-sm font-semibold text-ink">Organización<input className={inputClass} value={item.company} onChange={(event) => updateExperience(index, { company: event.target.value })} required maxLength={120} /></label>
                      <label className="text-sm font-semibold text-ink">Ubicación<input className={inputClass} value={item.location ?? ''} onChange={(event) => updateExperience(index, { location: event.target.value || null })} maxLength={120} /></label>
                      <label className="text-sm font-semibold text-ink">Periodo inicial<input className={inputClass} value={item.start} onChange={(event) => updateExperience(index, { start: event.target.value })} required maxLength={50} placeholder="Ej. Ene 2024" /></label>
                      {!item.current && <label className="text-sm font-semibold text-ink">Periodo final<input className={inputClass} value={item.end ?? ''} onChange={(event) => updateExperience(index, { end: event.target.value || null })} maxLength={50} placeholder="Ej. Dic 2025" /></label>}
                    </div>
                    <label className="mt-3 flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={item.current} onChange={(event) => updateExperience(index, { current: event.target.checked, end: null })} className="h-4 w-4 accent-green-700" />Actualmente trabajo aquí</label>
                    <label className="mt-3 block text-sm font-semibold text-ink">Descripción<textarea className={textareaClass} value={item.description ?? ''} onChange={(event) => updateExperience(index, { description: event.target.value || null })} rows={3} maxLength={1500} /></label>
                  </fieldset>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-xl font-bold text-ink">Educación</h2><p className="mt-1 text-sm text-ink-2">Agrega estudios concluidos o en curso.</p></div>
              <button type="button" onClick={() => setProfile((current) => ({ ...current, education: [...current.education, { institution: '', program: '', start: '', end: null, description: null }] }))} disabled={profile.education.length >= 10} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm font-semibold text-ink hover:bg-field disabled:opacity-50"><Plus className="h-4 w-4" />Agregar</button>
            </div>
            {fieldErrors.education && <p className="mb-3 text-sm text-red-700" role="alert">{fieldErrors.education}</p>}
            {profile.education.length === 0 ? <p className="mt-5 rounded-lg bg-field p-4 text-sm text-ink-2">Aún no agregas estudios. Esta sección es opcional.</p> : (
              <div className="mt-5 space-y-4">
                {profile.education.map((item, index) => (
                  <fieldset key={index} className="rounded-lg border border-line p-4">
                    <legend className="sr-only">Estudio {index + 1}</legend>
                    <div className="mb-3 flex justify-end"><button type="button" aria-label={`Quitar estudio ${index + 1}`} onClick={() => setProfile((current) => ({ ...current, education: current.education.filter((_, itemIndex) => itemIndex !== index) }))} className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" />Quitar</button></div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-semibold text-ink">Institución<input className={inputClass} value={item.institution} onChange={(event) => updateEducation(index, { institution: event.target.value })} required maxLength={150} /></label>
                      <label className="text-sm font-semibold text-ink">Programa o grado<input className={inputClass} value={item.program} onChange={(event) => updateEducation(index, { program: event.target.value })} required maxLength={150} /></label>
                      <label className="text-sm font-semibold text-ink">Periodo inicial<input className={inputClass} value={item.start} onChange={(event) => updateEducation(index, { start: event.target.value })} required maxLength={50} placeholder="Ej. 2022" /></label>
                      <label className="text-sm font-semibold text-ink">Periodo final<input className={inputClass} value={item.end ?? ''} onChange={(event) => updateEducation(index, { end: event.target.value || null })} maxLength={50} placeholder="Ej. En curso o 2026" /></label>
                    </div>
                    <label className="mt-3 block text-sm font-semibold text-ink">Descripción<textarea className={textareaClass} value={item.description ?? ''} onChange={(event) => updateEducation(index, { description: event.target.value || null })} rows={2} maxLength={1000} /></label>
                  </fieldset>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-7" aria-live="polite">
            <p className="text-sm font-semibold text-green-700">Vista previa</p>
            <h2 className="mt-1 text-xl font-bold text-ink">{account.name}</h2>
            {profile.title && <p className="mt-1 font-semibold text-ink-2">{profile.title}</p>}
            <p className="mt-2 text-sm text-ink-2">{account.email}{profile.phone ? ` · ${profile.phone}` : ''}</p>
            {profile.summary && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-ink-2">{profile.summary}</p>}
            {skillsText.trim() && <div className="mt-4"><h3 className="text-sm font-bold text-ink">Habilidades</h3><div className="mt-2 flex flex-wrap gap-2">{skillsText.split(/[\n,]/).map((skill) => skill.trim()).filter(Boolean).map((skill, index) => <span key={`${skill}-${index}`} className="rounded-full bg-field px-3 py-1 text-xs text-ink-2">{skill}</span>)}</div></div>}
            {profile.experience.length > 0 && <div className="mt-5"><h3 className="text-sm font-bold text-ink">Experiencia</h3><ul className="mt-2 space-y-3">{profile.experience.map((item, index) => <li key={index} className="border-l-2 border-green-700 pl-3"><p className="text-sm font-semibold text-ink">{item.position || 'Puesto'} · {item.company || 'Organización'}</p><p className="mt-0.5 text-xs text-ink-2">{[item.start, item.current ? 'Actual' : item.end, item.location].filter(Boolean).join(' · ')}</p>{item.description && <p className="mt-1 whitespace-pre-wrap text-sm text-ink-2">{item.description}</p>}</li>)}</ul></div>}
            {profile.education.length > 0 && <div className="mt-5"><h3 className="text-sm font-bold text-ink">Educación</h3><ul className="mt-2 space-y-2">{profile.education.map((item, index) => <li key={index}><p className="text-sm font-semibold text-ink">{item.program || 'Programa'} · {item.institution || 'Institución'}</p><p className="text-xs text-ink-2">{[item.start, item.end].filter(Boolean).join(' · ')}</p></li>)}</ul></div>}
          </section>

          <div className="flex justify-end pb-4"><button type="submit" disabled={saving} className="inline-flex h-12 items-center justify-center rounded-lg bg-black px-7 text-sm font-semibold text-white transition-colors hover:bg-ink disabled:cursor-wait disabled:opacity-60">{saving ? 'Guardando…' : 'Guardar CV'}</button></div>
        </form>
      </div>
      {saveSuccessOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 px-4 py-6" role="presentation">
          <section className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl sm:p-8" role="dialog" aria-modal="true" aria-labelledby="cv-saved-title" aria-describedby="cv-saved-message">
            <CheckCircle2 className="mx-auto h-12 w-12 text-green-700" aria-hidden="true" />
            <h2 id="cv-saved-title" className="mt-4 text-xl font-bold text-ink">CV guardado con éxito</h2>
            <p id="cv-saved-message" className="mt-2 text-sm leading-6 text-ink-2">Tu CV está listo para reutilizarlo en tus próximas postulaciones.</p>
            <button type="button" autoFocus onClick={() => setSaveSuccessOpen(false)} className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white transition-colors hover:bg-ink sm:w-auto">Entendido</button>
          </section>
        </div>
      )}
    </main>
  );
}
