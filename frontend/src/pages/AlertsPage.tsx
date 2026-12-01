import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BellRing, BriefcaseBusiness, Trash2 } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { alertsApi, type JobAlertDto } from '../services/alertsApi';

const field = 'mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 text-sm outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const button = 'inline-flex min-h-10 items-center justify-center rounded-lg bg-black px-4 text-sm font-semibold text-white hover:bg-ink disabled:opacity-60';
const modalityLabel = { presencial: 'Presencial', hibrido: 'Híbrido', remoto: 'Remoto' };

export function AlertsPage() {
  const { account, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [alerts, setAlerts] = useState<JobAlertDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (authLoading) return;
    if (!account) { navigate('/acceso?returnUrl=%2Falertas', { replace: true }); return; }
    let active = true;
    void alertsApi.list().then((items) => { if (active) setAlerts(items); })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'No se pudieron cargar las alertas.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [account, authLoading, navigate]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    const formElement = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const query = String(form.get('query') ?? '').trim();
    const location = String(form.get('location') ?? '').trim();
    const input = { query: query || undefined, location: location || undefined, modality: String(form.get('modality') ?? '') as 'presencial' | 'hibrido' | 'remoto' | '', frequency: 'instant' as const };
    if (!query && !location) { setError('Agrega una palabra clave o una ubicación.'); return; }
    if (query.length > 180 || location.length > 120) { setError('Revisa la longitud de la búsqueda y la ubicación.'); return; }
    setBusyId('create');
    try {
      const alert = await alertsApi.create({ ...input, modality: input.modality || undefined });
      setAlerts((current) => [alert, ...current]); setNotice('Alerta creada. Recibirás una notificación cuando se publique una vacante compatible.');
      formElement.reset();
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo crear la alerta.'); }
    finally { setBusyId(''); }
  }

  async function remove(id: string) {
    setBusyId(id); setError(''); setNotice('');
    try { await alertsApi.remove(id); setAlerts((current) => current.filter((alert) => alert.id !== id)); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo eliminar la alerta.'); }
    finally { setBusyId(''); }
  }

  if (authLoading || !account) return <main className="min-h-[65vh] bg-field px-4 py-10 text-center text-sm text-ink-2">Cargando tus alertas…</main>;
  return <main className="min-h-[65vh] bg-field px-4 py-10 sm:px-6"><div className="mx-auto max-w-3xl">
    <p className="text-sm font-semibold text-green-700">Mantente al día</p><h1 className="mt-1 text-3xl font-bold text-ink">Alertas de empleo</h1><p className="mt-2 text-sm text-ink-2">Recibirás avisos cuando se publique una vacante que coincida con los criterios.</p>
    {error && <p className="mt-4 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700" role="alert">{error}</p>}{notice && <p className="mt-4 rounded-lg border border-green-200 bg-white p-3 text-sm text-green-800" role="status">{notice}</p>}
    <form onSubmit={(event) => { void create(event); }} className="mt-6 rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6"><h2 className="font-bold text-ink">Crear alerta</h2><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold text-ink">Puesto o palabras clave<input className={field} name="query" maxLength={180} defaultValue={params.get('q') ?? ''} placeholder="Ej. diseño, QA" /></label><label className="text-sm font-semibold text-ink">Ubicación<input className={field} name="location" maxLength={120} defaultValue={params.get('l') ?? ''} placeholder="Ciudad o estado" /></label><label className="text-sm font-semibold text-ink">Modalidad<select className={field} name="modality" defaultValue=""><option value="">Cualquiera</option><option value="remoto">Remoto</option><option value="hibrido">Híbrido</option><option value="presencial">Presencial</option></select></label></div><p className="mt-3 text-xs text-ink-3">La alerta funciona en tiempo real cuando se publica una vacante compatible.</p><button disabled={busyId === 'create'} className={`${button} mt-4`} type="submit">{busyId === 'create' ? 'Guardando…' : 'Guardar alerta'}</button></form>
    <section className="mt-7"><div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold text-ink">Tus alertas</h2><span className="text-sm text-ink-2">{alerts.length}</span></div>{loading ? <p role="status" className="text-sm text-ink-2">Cargando alertas…</p> : alerts.length === 0 ? <div className="rounded-xl border border-line bg-white p-7 text-center"><BellRing className="mx-auto h-7 w-7 text-green-700" /><p className="mt-2 font-semibold text-ink">Aún no tienes alertas</p></div> : <div className="space-y-3">{alerts.map((alert) => <article key={alert.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-5"><div><h3 className="font-semibold text-ink">{alert.query || 'Cualquier puesto'}{alert.location ? ` · ${alert.location}` : ''}</h3><p className="mt-1 text-sm text-ink-2">{alert.modality ? modalityLabel[alert.modality] : 'Cualquier modalidad'} · {alert.frequency === 'instant' ? 'Instantánea' : alert.frequency === 'daily' ? 'Diaria' : 'Semanal'}</p></div><button type="button" disabled={busyId === alert.id} onClick={() => { void remove(alert.id); }} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:border-red-200 hover:text-red-700 disabled:opacity-60"><Trash2 className="h-4 w-4" />Eliminar</button></article>)}</div>}</section>
    <Link to="/empleos" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-green-700 hover:underline"><BriefcaseBusiness className="h-4 w-4" /> Explorar vacantes</Link>
  </div></main>;
}
