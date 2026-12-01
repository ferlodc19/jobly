import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, BriefcaseBusiness } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { ApiError } from '../services/apiClient';
import { createCompany, getMyCompany, type CompanyProfileInput } from '../services/companiesApi';

type EmployerMode = 'register' | 'login';
type RegisterStep = 1 | 2;
type CompanyDraft = {
  name: string;
  industry: string;
  hq: string;
  size: string;
  website: string;
  description: string;
};

const initialCompanyDraft: CompanyDraft = {
  name: '',
  industry: '',
  hq: '',
  size: '',
  website: '',
  description: '',
};

const fieldClass = 'mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 text-sm text-ink outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const areaClass = 'mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3.5 py-3 text-sm text-ink outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const emailPattern = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i;
const companySizes = new Set([
  '1 a 50 empleados',
  '51 a 200 empleados',
  '201 a 500 empleados',
  '501 a 1,000 empleados',
  'Más de 1,000 empleados',
]);

export function ForEmployersPage() {
  const { account, loading: authLoading, login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<EmployerMode>('register');
  const [step, setStep] = useState<RegisterStep>(1);
  const [checking, setChecking] = useState(true);
  const [companyMissing, setCompanyMissing] = useState(false);
  const [completingRecruiterRegistration, setCompletingRecruiterRegistration] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [retryLookup, setRetryLookup] = useState(0);
  const skipNextCompanyLookup = useRef(false);
  const [recruiter, setRecruiter] = useState({ name: '', email: '', password: '', legalConsent: false });
  const [loginDraft, setLoginDraft] = useState({ email: '', password: '' });
  const [companyDraft, setCompanyDraft] = useState<CompanyDraft>(initialCompanyDraft);
  const accountId = account?.id;

  useEffect(() => {
    if (authLoading) return;
    let active = true;

    // Ejecutar los cambios de estado tras el efecto evita desmontar la vista durante el render.
    void Promise.resolve().then(async () => {
      if (!accountId) {
        setChecking(false);
        return;
      }
      if (skipNextCompanyLookup.current) {
        skipNextCompanyLookup.current = false;
        setChecking(false);
        return;
      }

      setChecking(true);
      setError('');
      try {
        await getMyCompany();
        if (active) navigate('/empresa/panel', { replace: true });
      } catch (requestError) {
        if (!active) return;
        if (requestError instanceof ApiError && requestError.status === 404) {
          setCompanyMissing(true);
          setError('');
        } else {
          setError(requestError instanceof Error ? requestError.message : 'No se pudo consultar la empresa.');
        }
      } finally {
        if (active) setChecking(false);
      }
    });

    return () => { active = false; };
  }, [accountId, authLoading, navigate, retryLookup]);

  function changeMode(nextMode: EmployerMode) {
    setMode(nextMode);
    setError('');
    setFieldErrors({});
    setStep(1);
  }

  function handleRecruiterStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = recruiter.name.trim();
    const email = recruiter.email.trim().toLowerCase();
    const errors: Record<string, string> = {};

    if (name.length < 2 || name.length > 150) errors.name = 'Escribe tu nombre completo (de 2 a 150 caracteres).';
    if (!email || email.length > 254 || !emailPattern.test(email)) errors.email = 'Escribe un correo válido.';
    if (recruiter.password.trim().length === 0 || recruiter.password.length < 8 || recruiter.password.length > 128) {
      errors.password = 'La contraseña debe tener entre 8 y 128 caracteres.';
    }
    if (!recruiter.legalConsent) errors.legalConsent = 'Acepta el aviso de privacidad y los términos para continuar.';

    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setError('');
    setRecruiter((current) => ({ ...current, name, email }));
    setStep(2);
  }

  async function openCompanyDestination() {
    try {
      await getMyCompany();
      navigate('/empresa/panel', { replace: true });
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 404) {
        setCompanyMissing(true);
        setError('');
        return;
      }
      throw requestError;
    }
  }

  async function handleEmployerLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = loginDraft.email.trim().toLowerCase();
    const errors: Record<string, string> = {};
    if (!email || email.length > 254 || !emailPattern.test(email)) errors.email = 'Escribe un correo válido.';
    if (!loginDraft.password.trim()) errors.password = 'Escribe tu contraseña.';
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    setError('');
    setFieldErrors({});
    skipNextCompanyLookup.current = true;
    try {
      await login({ email, password: loginDraft.password });
      await openCompanyDestination();
    } catch (requestError) {
      skipNextCompanyLookup.current = false;
      setError(requestError instanceof Error ? requestError.message : 'No se pudo iniciar sesión. Intenta de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function companyInput(): CompanyProfileInput {
    return {
      name: companyDraft.name.trim(),
      industry: companyDraft.industry.trim(),
      hq: companyDraft.hq.trim(),
      size: companyDraft.size.trim(),
      website: companyDraft.website.trim() || undefined,
      description: companyDraft.description.trim() || undefined,
    };
  }

  function validateCompany(input: CompanyProfileInput) {
    const errors: Record<string, string> = {};
    if (!input.name || input.name.length < 2 || input.name.length > 150) errors.name = 'Escribe el nombre de la empresa (de 2 a 150 caracteres).';
    if (!input.industry || input.industry.length < 2 || input.industry.length > 100) errors.industry = 'Escribe el sector (de 2 a 100 caracteres).';
    if (!input.hq || input.hq.length < 2 || input.hq.length > 150) errors.hq = 'Escribe la ciudad o sede (de 2 a 150 caracteres).';
    if (!input.size || !companySizes.has(input.size)) errors.size = 'Selecciona un tamaño válido para la empresa.';
    if ((input.description?.length ?? 0) > 5000) errors.description = 'Usa hasta 5000 caracteres.';
    if ((input.website?.length ?? 0) > 255) errors.website = 'Usa hasta 255 caracteres.';
    if (input.website && !errors.website) {
      try {
        const url = new URL(input.website);
        if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname) {
          errors.website = 'El sitio debe comenzar con http:// o https://.';
        }
      } catch {
        errors.website = 'Escribe una URL completa que comience con http:// o https://.';
      }
    }
    return errors;
  }

  async function handleCompanyCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = companyInput();
    const errors = validateCompany(input);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setError('Revisa los campos marcados para continuar.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setFieldErrors({});
    let recruiterAccountCreated = false;
    try {
      if (!account) {
        skipNextCompanyLookup.current = true;
        await register({
          name: recruiter.name.trim(),
          email: recruiter.email.trim().toLowerCase(),
          password: recruiter.password,
          legalConsent: recruiter.legalConsent,
        });
        recruiterAccountCreated = true;
        setCompletingRecruiterRegistration(true);
        setCompanyMissing(true);
        setRecruiter((current) => ({ ...current, password: '' }));
      }
      await createCompany(input);
      navigate('/empresa/panel', { replace: true });
    } catch (requestError) {
      if (!recruiterAccountCreated) {
        // Si Identity no creó la sesión, se puede reintentar el registro o cambiar al inicio de sesión.
        skipNextCompanyLookup.current = false;
      }
      if (requestError instanceof ApiError && requestError.fieldErrors) setFieldErrors(requestError.fieldErrors);
      setError(requestError instanceof Error ? requestError.message : 'No se pudo registrar la empresa. Intenta de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (authLoading || checking) {
    return <main className="min-h-[65vh] bg-field px-4 py-16 text-center text-sm text-ink-2" role="status">Cargando el portal de empresas...</main>;
  }

  const shouldShowCompanyForm = Boolean(account && companyMissing);

  return (
    <main className="min-h-[70vh] bg-field px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <section className="rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-8">
          <Link to="/" className="text-sm font-semibold text-green-700 hover:underline">← Inicio</Link>
          <div className="mt-5 flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-mint-50 text-green-700"><Building2 aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-green-700">Jobly · Portal de reclutadores</p>
              <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">
                {shouldShowCompanyForm ? 'Registra tu empresa' : mode === 'register' ? 'Publica vacantes en Jobly' : 'Ingresa a tu portal'}
              </h1>
              <p className="mt-2 text-sm leading-6 text-ink-2">
                {shouldShowCompanyForm
                  ? 'Completa los datos de tu organización para acceder a la gestión de vacantes y candidaturas.'
                  : 'Crea o administra el perfil de tu empresa y conecta con personas candidatas.'}
              </p>
            </div>
          </div>

          {!account && (
            <div className="mt-6 grid grid-cols-2 rounded-lg bg-field p-1" role="tablist" aria-label="Acceso para empresas">
              <button type="button" role="tab" aria-selected={mode === 'register'} onClick={() => changeMode('register')} className={`min-h-10 rounded-md px-2 text-sm font-semibold transition-colors ${mode === 'register' ? 'bg-white text-ink shadow-xs' : 'text-ink-2 hover:text-ink'}`}>
                Registrar mi empresa
              </button>
              <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => changeMode('login')} className={`min-h-10 rounded-md px-2 text-sm font-semibold transition-colors ${mode === 'login' ? 'bg-white text-ink shadow-xs' : 'text-ink-2 hover:text-ink'}`}>
                Iniciar sesión como empresa
              </button>
            </div>
          )}

          {error && <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}

          {!account && mode === 'register' && step === 1 && (
            <form onSubmit={handleRecruiterStep} noValidate className="mt-6 space-y-4">
              <div className="flex items-center gap-3 rounded-lg bg-mint-50 p-3 text-sm font-semibold text-green-800">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-green-700 text-white">1</span>
                <span>Paso 1 de 2 · Datos del reclutador</span>
              </div>
              <label className="block text-sm font-semibold text-ink">
                Nombre completo
                <input className={fieldClass} name="recruiter-name" value={recruiter.name} onChange={(event) => setRecruiter((current) => ({ ...current, name: event.target.value }))} autoComplete="name" maxLength={150} required />
                {fieldErrors.name && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.name}</span>}
              </label>
              <label className="block text-sm font-semibold text-ink">
                Correo corporativo
                <input className={fieldClass} name="recruiter-email" type="email" value={recruiter.email} onChange={(event) => setRecruiter((current) => ({ ...current, email: event.target.value }))} autoComplete="email" maxLength={254} required />
                {fieldErrors.email && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.email}</span>}
              </label>
              <label className="block text-sm font-semibold text-ink">
                Contraseña
                <input className={fieldClass} name="recruiter-password" type="password" value={recruiter.password} onChange={(event) => setRecruiter((current) => ({ ...current, password: event.target.value }))} autoComplete="new-password" minLength={8} maxLength={128} required />
                <span className="mt-1 block text-xs font-normal text-ink-3">Usa al menos 8 caracteres.</span>
                {fieldErrors.password && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.password}</span>}
              </label>
              <label className="flex items-start gap-2.5 text-xs leading-5 text-ink-2">
                <input type="checkbox" checked={recruiter.legalConsent} onChange={(event) => setRecruiter((current) => ({ ...current, legalConsent: event.target.checked }))} className="mt-1 h-4 w-4 shrink-0 accent-green-700" />
                <span>Acepto el <Link to="/privacidad" className="font-semibold text-green-700 underline">Aviso de privacidad</Link> y los <Link to="/terminos" className="font-semibold text-green-700 underline">Términos y condiciones</Link>.</span>
              </label>
              {fieldErrors.legalConsent && <p className="text-xs text-red-700">{fieldErrors.legalConsent}</p>}
              <button type="submit" className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink">Continuar a datos de la empresa</button>
            </form>
          )}

          {!account && mode === 'register' && step === 2 && (
            <form onSubmit={(event) => { void handleCompanyCreate(event); }} noValidate className="mt-6 space-y-4">
              <div className="flex items-center gap-3 rounded-lg bg-mint-50 p-3 text-sm font-semibold text-green-800">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-green-700 text-white">2</span>
                <span>Paso 2 de 2 · Datos de la empresa</span>
              </div>
              <CompanyFields draft={companyDraft} onChange={setCompanyDraft} fieldErrors={fieldErrors} />
              <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-950">No incluyas datos personales ni información confidencial en el perfil de tu empresa.</p>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <button type="button" onClick={() => { setStep(1); setError(''); setFieldErrors({}); }} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line-strong px-5 text-sm font-semibold text-ink hover:bg-field">Volver</button>
                <button type="submit" disabled={isSubmitting} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink disabled:cursor-wait disabled:opacity-60"><BriefcaseBusiness className="h-4 w-4" />{isSubmitting ? account ? 'Registrando empresa...' : 'Creando cuenta y empresa...' : 'Crear cuenta y registrar empresa'}</button>
              </div>
            </form>
          )}

          {!account && mode === 'login' && (
            <form onSubmit={(event) => { void handleEmployerLogin(event); }} className="mt-6 space-y-4" noValidate>
              <label className="block text-sm font-semibold text-ink">
                Correo corporativo
                <input className={fieldClass} name="email" type="email" value={loginDraft.email} onChange={(event) => setLoginDraft((current) => ({ ...current, email: event.target.value }))} autoComplete="username" maxLength={254} required />
                {fieldErrors.email && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.email}</span>}
              </label>
              <label className="block text-sm font-semibold text-ink">
                Contraseña
                <input className={fieldClass} name="password" type="password" value={loginDraft.password} onChange={(event) => setLoginDraft((current) => ({ ...current, password: event.target.value }))} autoComplete="current-password" maxLength={128} required />
                {fieldErrors.password && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.password}</span>}
              </label>
              <button type="submit" disabled={isSubmitting} className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink disabled:cursor-wait disabled:opacity-60">{isSubmitting ? 'Iniciando sesión...' : 'Entrar al portal de empresas'}</button>
            </form>
          )}

          {shouldShowCompanyForm && (
            <form onSubmit={(event) => { void handleCompanyCreate(event); }} noValidate className="mt-6 space-y-4">
              {completingRecruiterRegistration && (
                <div className="flex items-center gap-3 rounded-lg bg-mint-50 p-3 text-sm font-semibold text-green-800">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-green-700 text-white">2</span>
                  <span>Paso 2 de 2 · Datos de la empresa</span>
                </div>
              )}
              <CompanyFields draft={companyDraft} onChange={setCompanyDraft} fieldErrors={fieldErrors} />
              <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-950">No incluyas datos personales ni información confidencial en el perfil de tu empresa.</p>
              <button type="submit" disabled={isSubmitting} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink disabled:cursor-wait disabled:opacity-60 sm:w-auto"><BriefcaseBusiness className="h-4 w-4" />{isSubmitting ? 'Guardando...' : 'Registrar empresa'}</button>
            </form>
          )}

          {account && !companyMissing && error && <button type="button" onClick={() => setRetryLookup((current) => current + 1)} className="mt-5 text-sm font-semibold text-green-700 underline">Reintentar consulta</button>}
        </section>
        <p className="mt-5 text-center text-sm text-ink-2">¿Buscas empleo? <Link to="/acceso" className="font-semibold text-green-700 hover:underline">Inicia sesión como candidato</Link></p>
      </div>
    </main>
  );
}

function CompanyFields({
  draft,
  onChange,
  fieldErrors,
}: {
  draft: CompanyDraft;
  onChange: (updater: (current: CompanyDraft) => CompanyDraft) => void;
  fieldErrors: Record<string, string>;
}) {
  function update(field: keyof CompanyDraft, value: string) {
    onChange((current) => ({ ...current, [field]: value }));
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-ink">
          Nombre de la empresa
          <input className={fieldClass} name="name" value={draft.name} onChange={(event) => update('name', event.target.value)} maxLength={150} required autoComplete="organization" />
          {fieldErrors.name && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.name}</span>}
        </label>
        <label className="block text-sm font-semibold text-ink">
          Sector
          <input className={fieldClass} name="industry" value={draft.industry} onChange={(event) => update('industry', event.target.value)} maxLength={100} required placeholder="Ej. Software" />
          {fieldErrors.industry && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.industry}</span>}
        </label>
        <label className="block text-sm font-semibold text-ink">
          Ciudad o sede
          <input className={fieldClass} name="hq" value={draft.hq} onChange={(event) => update('hq', event.target.value)} maxLength={150} required placeholder="Ej. Ciudad de México" />
          {fieldErrors.hq && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.hq}</span>}
        </label>
        <label className="block text-sm font-semibold text-ink">
          Tamaño
          <select className={fieldClass} name="size" value={draft.size} onChange={(event) => update('size', event.target.value)} required>
            <option value="" disabled>Selecciona el tamaño</option>
            <option>1 a 50 empleados</option>
            <option>51 a 200 empleados</option>
            <option>201 a 500 empleados</option>
            <option>501 a 1,000 empleados</option>
            <option>Más de 1,000 empleados</option>
          </select>
          {fieldErrors.size && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.size}</span>}
        </label>
      </div>
      <label className="block text-sm font-semibold text-ink">
        Sitio web <span className="font-normal text-ink-3">(opcional)</span>
        <input className={fieldClass} name="website" type="url" value={draft.website} onChange={(event) => update('website', event.target.value)} maxLength={255} placeholder="https://ejemplo.test" />
        {fieldErrors.website && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.website}</span>}
      </label>
      <label className="block text-sm font-semibold text-ink">
        Descripción <span className="font-normal text-ink-3">(opcional)</span>
        <textarea className={areaClass} name="description" value={draft.description} onChange={(event) => update('description', event.target.value)} rows={4} maxLength={5000} placeholder="Describe brevemente la organización y su actividad." />
        {fieldErrors.description && <span className="mt-1 block text-xs font-normal text-red-700">{fieldErrors.description}</span>}
      </label>
    </>
  );
}
