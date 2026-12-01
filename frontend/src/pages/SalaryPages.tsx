import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Banknote, MapPin } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { getCompanies } from '../services/companiesApi';
import { salariesApi, type SalaryReport, type SalarySearchResult } from '../services/salariesApi';
import type { Company } from '../types/jobly';

const shell = 'min-h-[65vh] bg-field px-4 py-8 sm:px-6 sm:py-10';
const card = 'rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6';
const input = 'mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const button = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink disabled:opacity-60';
const money = (amount: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(amount);
const slugify = (value: string) => value.toLocaleLowerCase('es-MX').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function SalariesPage() {
  const [params] = useSearchParams();
  const q = params.get('q') ?? '';
  const location = params.get('location') ?? '';
  const companyId = params.get('companyId') ?? '';
  const period = params.get('period') === 'annual' ? 'annual' : 'monthly';
  const [data, setData] = useState<SalarySearchResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void salariesApi.list({ q, location, companyId, period }).then((value) => { if (active) { setData(value); setError(''); } })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'No se pudieron cargar los sueldos.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [q, location, companyId, period]);

  return <main className={shell}><div className="mx-auto max-w-5xl">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-semibold text-green-700">Explora el mercado laboral</p><h1 className="mt-1 text-3xl font-bold text-ink">Sueldos por puesto</h1><p className="mt-2 text-sm text-ink-2">Reportes aprobados con datos sintéticos para el proyecto académico.</p></div><Link to="/sueldos/agregar" className={button}><Banknote className="mr-2 h-4 w-4" /> Compartir sueldo</Link></header>
    <form action="/sueldos" className={`${card} mt-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto]`}><label className="sr-only" htmlFor="salary-q">Puesto</label><input id="salary-q" name="q" defaultValue={q} placeholder="Puesto o palabra clave" className={input.replace('mt-1.5 ', '')} /><label className="sr-only" htmlFor="salary-location">Ubicación</label><input id="salary-location" name="location" defaultValue={location} placeholder="Ciudad o remoto" className={input.replace('mt-1.5 ', '')} /><select aria-label="Periodo" name="period" defaultValue={period} className={input.replace('mt-1.5 ', '')}><option value="monthly">Mensual</option><option value="annual">Anual</option></select><button className={button} type="submit">Buscar</button></form>
    {loading ? <p className="mt-6 text-sm text-ink-2" role="status">Cargando reportes…</p> : error ? <p className={`${card} mt-6 text-sm text-red-700`} role="alert">{error}</p> : <>
      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Resumen estadístico">{[['Mínimo', data?.summary.min], ['Promedio', data?.summary.avg], ['Máximo', data?.summary.max], ['Reportes', data?.summary.count]].map(([label, value]) => <article key={String(label)} className={card}><p className="text-sm text-ink-2">{label}</p><p className="mt-1 text-xl font-bold text-ink">{label === 'Reportes' ? value ?? 0 : money(Number(value ?? 0))}</p></article>)}</section>
      <h2 className="mt-8 text-xl font-bold text-ink">Reportes aprobados</h2><div className="mt-4 space-y-3">{data?.items.map((item) => <SalaryCard key={item.id} report={item} />)}{!data?.items.length && <p className={card}>No hay reportes aprobados con esos filtros.</p>}</div>
    </>}
  </div></main>;
}

export function SalaryDetailPage() {
  const { puesto = '' } = useParams<{ puesto: string }>();
  const [params] = useSearchParams();
  const companyId = params.get('companyId') ?? '';
  const [reports, setReports] = useState<SalaryReport[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { let active = true; void salariesApi.list({ companyId }).then((data) => { if (active) setReports(data.items.filter((item) => slugify(item.jobTitle) === puesto)); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [puesto, companyId]);
  if (loading) return <main className={shell}>Cargando reportes…</main>;
  const role = reports[0]?.jobTitle;
  const average = reports.length ? reports.reduce((sum, item) => sum + item.totalCompensation, 0) / reports.length : 0;
  if (!role) return <main className={`${shell} grid place-items-center`}><section className={`${card} max-w-lg text-center`}><h1 className="text-2xl font-bold text-ink">Aún no hay datos para este puesto</h1><Link to="/sueldos" className="mt-5 inline-flex items-center gap-2 font-semibold text-green-700"><ArrowLeft className="h-4 w-4" /> Explorar sueldos</Link></section></main>;
  return <main className={shell}><div className="mx-auto max-w-4xl"><Link to="/sueldos" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2"><ArrowLeft className="h-4 w-4" /> Todos los puestos</Link><header className={`${card} mt-4`}><p className="text-sm font-semibold text-green-700">Promedio mensual</p><h1 className="mt-1 text-3xl font-bold text-ink">{role}</h1><p className="mt-4 text-4xl font-bold text-ink">{money(average)}</p><p className="mt-2 text-sm text-ink-2">{reports.length} reportes aprobados · datos sintéticos</p></header><h2 className="mt-7 text-xl font-bold text-ink">Reportes</h2><div className="mt-3 space-y-3">{reports.map((item) => <SalaryCard key={item.id} report={item} />)}</div></div></main>;
}

function SalaryCard({ report }: { report: SalaryReport }) {
  return <article className={`${card} flex flex-wrap items-start justify-between gap-3`}><div><h3 className="font-semibold text-ink">{report.jobTitle}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2"><MapPin className="h-4 w-4" />{report.location} · {report.yearsExperience} años de experiencia</p><p className="mt-1 text-xs text-ink-3">Reporte sintético · {report.reportedAt}</p></div><div className="text-right"><p className="font-bold text-ink">{money(report.totalCompensation)} / {report.period === 'annual' ? 'año' : 'mes'}</p><p className="mt-1 text-xs text-ink-3">Base {money(report.basePay)} + adicionales {money(report.additionalCompensation)}</p></div></article>;
}

export function SalaryFormPage() {
  const { account } = useAuth();
  const navigate = useNavigate();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => { let active = true; void getCompanies({ pageSize: 100 }).then((page) => { if (active) setCompanies(page.items); }).catch(() => { if (active) setError('No se pudieron cargar las empresas.'); }); return () => { active = false; }; }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setFieldErrors({});
    if (!account) { navigate('/acceso?returnUrl=%2Fsueldos%2Fagregar'); return; }
    const form = new FormData(event.currentTarget);
    const input = { companyId: String(form.get('companyId') ?? ''), jobTitle: String(form.get('jobTitle') ?? '').trim(), location: String(form.get('location') ?? '').trim(), yearsExperience: String(form.get('yearsExperience') ?? ''), basePay: Number(form.get('basePay')), additionalCompensation: Number(form.get('additionalCompensation')), period: String(form.get('period') ?? 'monthly') as 'monthly' | 'annual' };
    const errors: Record<string, string> = {};
    if (!input.companyId) errors.companyId = 'Selecciona una empresa.';
    if (!input.jobTitle || input.jobTitle.length > 150) errors.jobTitle = 'Escribe un puesto (máximo 150 caracteres).';
    if (!input.location || input.location.length > 120) errors.location = 'Escribe una ubicación general (máximo 120 caracteres).';
    if (!Number.isFinite(input.basePay) || input.basePay < 1 || input.basePay > 2_000_000) errors.basePay = 'Ingresa un monto sintético entre 1 y 2,000,000.';
    if (!Number.isFinite(input.additionalCompensation) || input.additionalCompensation < 0) errors.additionalCompensation = 'El monto no puede ser negativo.';
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }
    setBusy(true);
    try { await salariesApi.create(input); setSubmitted(true); }
    catch (e) { if (e && typeof e === 'object' && 'fieldErrors' in e) setFieldErrors((e as { fieldErrors?: Record<string, string> }).fieldErrors ?? {}); setError(e instanceof Error ? e.message : 'No se pudo enviar el reporte.'); }
    finally { setBusy(false); }
  }
  if (!account) return <main className={shell}><section className={`${card} mx-auto max-w-xl text-center`}><h1 className="text-2xl font-bold">Inicia sesión para reportar un sueldo</h1><Link to="/acceso?returnUrl=%2Fsueldos%2Fagregar" className={`${button} mt-5`}>Ir a acceso</Link></section></main>;
  return <main className={shell}><div className="mx-auto max-w-2xl"><Link to="/sueldos" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2"><ArrowLeft className="h-4 w-4" /> Volver a sueldos</Link><section className={`${card} mt-4`}>
    {submitted ? <div className="py-5 text-center" role="status"><h1 className="text-2xl font-bold text-ink">Reporte enviado a revisión</h1><p className="mt-2 text-sm text-ink-2">Solo se publicará si lo aprueba moderación. Se guardó como información sintética.</p><Link to="/sueldos" className={`${button} mt-5`}>Volver a sueldos</Link></div> : <><p className="text-sm font-semibold text-green-700">Aporta una referencia</p><h1 className="mt-1 text-2xl font-bold text-ink">Comparte un sueldo</h1><p className="mt-2 text-sm text-ink-2">Utiliza exclusivamente datos ficticios de prueba; no incluyas datos personales ni salarios reales.</p>{error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}
      <form onSubmit={(event) => { void submit(event); }} className="mt-6 space-y-4"><label className="block text-sm font-semibold text-ink">Empresa<select name="companyId" required className={input}><option value="">Selecciona una empresa</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select>{fieldErrors.companyId && <span className="mt-1 block text-xs text-red-700">{fieldErrors.companyId}</span>}</label><label className="block text-sm font-semibold text-ink">Puesto<input name="jobTitle" required maxLength={150} className={input} />{fieldErrors.jobTitle && <span className="mt-1 block text-xs text-red-700">{fieldErrors.jobTitle}</span>}</label><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-ink">Ubicación general<input name="location" required maxLength={120} className={input} />{fieldErrors.location && <span className="mt-1 block text-xs text-red-700">{fieldErrors.location}</span>}</label><label className="block text-sm font-semibold text-ink">Experiencia<select name="yearsExperience" className={input}><option value="0-2">0–2 años</option><option value="3-5">3–5 años</option><option value="6+">6+ años</option></select></label></div><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-ink">Sueldo base (MXN)<input name="basePay" type="number" min="1" max="2000000" required className={input} />{fieldErrors.basePay && <span className="mt-1 block text-xs text-red-700">{fieldErrors.basePay}</span>}</label><label className="block text-sm font-semibold text-ink">Compensación adicional (MXN)<input name="additionalCompensation" type="number" min="0" max="2000000" defaultValue="0" required className={input} />{fieldErrors.additionalCompensation && <span className="mt-1 block text-xs text-red-700">{fieldErrors.additionalCompensation}</span>}</label></div><label className="block text-sm font-semibold text-ink">Periodo<select name="period" className={input}><option value="monthly">Mensual</option><option value="annual">Anual</option></select></label><label className="flex items-start gap-2 text-sm text-ink-2"><input required type="checkbox" className="mt-1 accent-green-700" />Confirmo que estos datos son sintéticos y no identifican a una persona.</label><button disabled={busy} className={`${button} w-full`} type="submit">{busy ? 'Enviando…' : 'Enviar a revisión'}</button></form></>}
  </section></div></main>;
}
