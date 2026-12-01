import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, BriefcaseBusiness } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { ApiError } from '../services/apiClient';
import { createCompany, getMyCompany, type CompanyProfileInput } from '../services/companiesApi';

const fieldClass = 'mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 text-sm text-ink outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const areaClass = 'mt-1.5 w-full rounded-lg border border-line-strong bg-white px-3.5 py-3 text-sm text-ink outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';

export function ForEmployersPage() {
  const { account, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [companyMissing, setCompanyMissing] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!account) {
      navigate('/acceso?returnUrl=%2Fpara-empresas', { replace: true });
      return;
    }
    let active = true;
    void getMyCompany()
      .then(() => { if (active) navigate('/empresa/panel', { replace: true }); })
      .catch((requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof ApiError && requestError.status === 404) { setCompanyMissing(true); setError(''); }
        else setError(requestError instanceof Error ? requestError.message : 'No se pudo consultar la empresa.');
      })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [account, authLoading, navigate]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input: CompanyProfileInput = {
      name: String(data.get('name') ?? '').trim(),
      industry: String(data.get('industry') ?? '').trim(),
      hq: String(data.get('hq') ?? '').trim(),
      size: String(data.get('size') ?? '').trim(),
      website: String(data.get('website') ?? '').trim() || undefined,
      description: String(data.get('description') ?? '').trim() || undefined,
    };
    const errors: Record<string, string> = {};
    if (!input.name || input.name.length > 150) errors.name = 'Escribe el nombre (hasta 150 caracteres).';
    if (!input.industry || input.industry.length > 100) errors.industry = 'Escribe el sector (hasta 100 caracteres).';
    if (!input.hq || input.hq.length > 150) errors.hq = 'Escribe la ciudad o sede (hasta 150 caracteres).';
    if (!input.size || input.size.length > 80) errors.size = 'Selecciona el tamaño de la empresa.';
    if ((input.description?.length ?? 0) > 5000) errors.description = 'Usa hasta 5000 caracteres.';
    if ((input.website?.length ?? 0) > 255) errors.website = 'Usa hasta 255 caracteres.';
    if (input.website && !errors.website) {
      try {
        const url = new URL(input.website);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') errors.website = 'El sitio debe comenzar con http:// o https://.';
      } catch {
        errors.website = 'Escribe una URL completa que comience con http:// o https://.';
      }
    }
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }
    setSaving(true);
    setError('');
    setFieldErrors({});
    try {
      await createCompany(input);
      navigate('/empresa/panel', { replace: true });
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.fieldErrors) setFieldErrors(requestError.fieldErrors);
      setError(requestError instanceof Error ? requestError.message : 'No se pudo registrar la empresa.');
    } finally {
      setSaving(false);
    }
  }

  if (authLoading || checking) return <main className="min-h-[65vh] bg-field px-4 py-16 text-center text-sm text-ink-2" role="status">Cargando acceso para empresas…</main>;
  if (!account) return null;

  return (
    <main className="min-h-[70vh] bg-field px-4 py-8 sm:px-6 sm:py-12">
      <section className="mx-auto max-w-3xl rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-8">
        <Link to="/" className="text-sm font-semibold text-green-700 hover:underline">← Inicio</Link>
        <div className="mt-5 flex items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-mint-50 text-green-700"><Building2 aria-hidden="true" /></span>
          <div><p className="text-sm font-semibold text-green-700">Portal de reclutadores</p><h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">Registra tu empresa</h1><p className="mt-2 text-sm leading-6 text-ink-2">Una cuenta administra una empresa. Después podrás publicar vacantes y revisar candidaturas del prototipo.</p></div>
        </div>
        {error && <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
        {companyMissing && <form onSubmit={(event) => { void handleCreate(event); }} className="mt-6 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold text-ink">Nombre de la empresa<input className={fieldClass} name="name" maxLength={150} required autoComplete="organization" />{fieldErrors.name && <span className="text-xs font-normal text-red-700">{fieldErrors.name}</span>}</label>
            <label className="text-sm font-semibold text-ink">Sector<input className={fieldClass} name="industry" maxLength={100} required placeholder="Ej. Software" />{fieldErrors.industry && <span className="text-xs font-normal text-red-700">{fieldErrors.industry}</span>}</label>
            <label className="text-sm font-semibold text-ink">Ciudad o sede<input className={fieldClass} name="hq" maxLength={150} required placeholder="Ej. Ciudad de México" />{fieldErrors.hq && <span className="text-xs font-normal text-red-700">{fieldErrors.hq}</span>}</label>
            <label className="text-sm font-semibold text-ink">Tamaño<select className={fieldClass} name="size" defaultValue="" required><option value="" disabled>Selecciona el tamaño</option><option>1 a 50 empleados</option><option>51 a 200 empleados</option><option>201 a 500 empleados</option><option>501 a 1,000 empleados</option><option>Más de 1,000 empleados</option></select>{fieldErrors.size && <span className="text-xs font-normal text-red-700">{fieldErrors.size}</span>}</label>
          </div>
          <label className="block text-sm font-semibold text-ink">Sitio web <span className="font-normal text-ink-3">(opcional)</span><input className={fieldClass} name="website" type="url" maxLength={255} placeholder="https://ejemplo.test" />{fieldErrors.website && <span className="text-xs font-normal text-red-700">{fieldErrors.website}</span>}</label>
          <label className="block text-sm font-semibold text-ink">Descripción <span className="font-normal text-ink-3">(opcional)</span><textarea className={areaClass} name="description" rows={4} maxLength={5000} placeholder="Describe brevemente la organización y su actividad." />{fieldErrors.description && <span className="text-xs font-normal text-red-700">{fieldErrors.description}</span>}</label>
          <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-950">Proyecto académico: usa información ficticia y no incluyas datos privados de personas.</p>
          <button disabled={saving} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink disabled:opacity-60 sm:w-auto"><BriefcaseBusiness className="h-4 w-4" />{saving ? 'Guardando…' : 'Registrar empresa'}</button>
        </form>}
        {!companyMissing && error && <button type="button" onClick={() => window.location.reload()} className="mt-5 text-sm font-semibold text-green-700 underline">Reintentar</button>}
      </section>
    </main>
  );
}
