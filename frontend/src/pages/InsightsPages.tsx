import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Banknote, MapPin } from 'lucide-react';
import { MOCK_INTERVIEWS, MOCK_SALARIES } from '../data/mockInsights';
import { MOCK_COMPANIES } from '../services/mockData';

const shell = 'min-h-[65vh] bg-field px-4 py-8 sm:px-6 sm:py-10';
const card = 'rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6';
const input = 'mt-1.5 h-11 w-full rounded-lg border border-line-strong bg-white px-3.5 font-normal outline-none focus:border-green-700 focus:ring-2 focus:ring-green-700/15';
const button = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 text-sm font-semibold text-white hover:bg-ink';
const money = (amount: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(amount);
const slugify = (value: string) => value.toLocaleLowerCase('es-MX').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function InterviewsPage() {
  const { slug } = useParams<{ slug: string }>();
  const company = MOCK_COMPANIES.find((item) => item.slug === slug);
  if (!company) return <main className={`${shell} grid place-items-center`}><section className={`${card} text-center`}><h1 className="text-2xl font-bold">No encontramos esa empresa</h1><Link to="/empresas" className="mt-4 inline-block font-semibold text-green-700">Ver empresas</Link></section></main>;
  const interviews = MOCK_INTERVIEWS.filter((item) => item.companyId === company.id);
  const outcomeLabels = { accepted: 'Recibió oferta', declined: 'Rechazó la oferta', no_offer: 'No recibió oferta' };
  const experienceLabels = { positive: 'Positiva', neutral: 'Neutral', negative: 'Difícil' };
  return <main className={shell}>
    <div className="mx-auto max-w-4xl">
      <Link to={`/empresas/${company.slug}`} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2 hover:text-green-700"><ArrowLeft className="h-4 w-4" /> Perfil de {company.name}</Link>
      <header className="py-6"><p className="text-sm font-semibold text-green-700">Experiencias de candidatos</p><h1 className="mt-1 text-3xl font-bold text-ink">Entrevistas en {company.name}</h1><p className="mt-2 text-sm text-ink-2">Relatos y preguntas de ejemplo para conocer el proceso.</p></header>
      <div className="space-y-4">{interviews.map((interview) => <article key={interview.id} className={card}>
        <div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-lg font-bold text-ink">{interview.jobTitle}</h2><p className="mt-1 text-sm text-ink-2">{experienceLabels[interview.experience]} · Dificultad: {interview.difficulty === 'easy' ? 'fácil' : interview.difficulty === 'hard' ? 'alta' : 'media'}</p></div><span className="rounded-full bg-mint-50 px-3 py-1 text-sm font-semibold text-green-700">{outcomeLabels[interview.outcome]}</span></div>
        <p className="mt-4 text-sm leading-6 text-ink-2">{interview.text}</p>
        <h3 className="mt-5 font-semibold text-ink">Preguntas que podrían aparecer</h3><ul className="mt-2 list-inside list-disc space-y-2 text-sm text-ink-2">{interview.questions.map((q) => <li key={q.question}>{q.question}{q.suggestedAnswer && <p className="ml-5 mt-1 list-none text-ink-3">Sugerencia: {q.suggestedAnswer}</p>}</li>)}</ul>
      </article>)}</div>
      <p className="mt-5 text-xs text-ink-3">Contenido demostrativo. Las experiencias no corresponden a reportes verificados.</p>
    </div>
  </main>;
}

export function SalariesPage() {
  const [params] = useSearchParams();
  const query = params.get('q') ?? '';
  const location = params.get('l') ?? '';
  const roles = [...new Set(MOCK_SALARIES.map((salary) => salary.jobTitle))];
  return <main className={shell}><div className="mx-auto max-w-5xl">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-semibold text-green-700">Explora el mercado laboral</p><h1 className="mt-1 text-3xl font-bold text-ink">Sueldos por puesto</h1><p className="mt-2 text-sm text-ink-2">Consulta rangos de referencia basados en datos ficticios de demostración.</p></div><Link to="/sueldos/agregar" className={button}><Banknote className="mr-2 h-4 w-4" /> Compartir sueldo</Link></header>
    <form action="/sueldos" className={`${card} mt-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto]`}><label className="sr-only" htmlFor="role-search">Puesto</label><input id="role-search" name="q" defaultValue={query} placeholder="Puesto o palabra clave" className={input.replace('mt-1.5 ', '')} /><label className="sr-only" htmlFor="location-search">Ubicación</label><input id="location-search" name="l" defaultValue={location} placeholder="Ciudad o remoto" className={input.replace('mt-1.5 ', '')} /><button className={button} type="submit">Buscar</button></form>
    <h2 className="mt-8 text-xl font-bold text-ink">Puestos destacados</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{roles.filter((role) => (!query || role.toLocaleLowerCase('es-MX').includes(query.toLocaleLowerCase('es-MX'))) && (!location || MOCK_SALARIES.some((salary) => salary.jobTitle === role && salary.location.toLocaleLowerCase('es-MX').includes(location.toLocaleLowerCase('es-MX'))))).map((role) => {
      const entries = MOCK_SALARIES.filter((salary) => salary.jobTitle === role && (!location || salary.location.toLocaleLowerCase('es-MX').includes(location.toLocaleLowerCase('es-MX'))));
      const avg = entries.reduce((sum, salary) => sum + salary.basePay + salary.extraPay, 0) / entries.length;
      return <Link key={role} to={`/sueldos/${slugify(role)}`} className={`${card} group flex items-center justify-between gap-3 hover:border-green-700`}><span><span className="block font-semibold text-ink">{role}</span><span className="mt-1 block text-sm text-ink-2">Promedio mensual de muestra: {money(avg)}</span></span><ArrowRight className="h-5 w-5 shrink-0 text-ink-3 group-hover:text-green-700" /></Link>;
    })}{(query || location) && !roles.some((role) => (!query || role.toLocaleLowerCase('es-MX').includes(query.toLocaleLowerCase('es-MX'))) && (!location || MOCK_SALARIES.some((salary) => salary.jobTitle === role && salary.location.toLocaleLowerCase('es-MX').includes(location.toLocaleLowerCase('es-MX'))))) && <p className={`${card} sm:col-span-2`}>No encontramos sueldos de muestra con esos filtros. Prueba otro puesto o ubicación.</p>}</div>
    <p className="mt-5 text-xs text-ink-3">Los montos son ejemplos para el prototipo; no representan una encuesta salarial real.</p>
  </div></main>;
}

export function SalaryDetailPage() {
  const { puesto = '' } = useParams<{ puesto: string }>();
  const [params] = useSearchParams();
  const role = MOCK_SALARIES.find((item) => slugify(item.jobTitle) === puesto)?.jobTitle;
  const companySlug = params.get('empresa');
  const company = MOCK_COMPANIES.find((item) => item.slug === companySlug);
  const salaries = MOCK_SALARIES.filter((item) => slugify(item.jobTitle) === puesto && (!company || item.companyId === company.id));
  const average = salaries.length ? salaries.reduce((sum, item) => sum + item.basePay + item.extraPay, 0) / salaries.length : 0;
  if (!role || !salaries.length) return <main className={`${shell} grid place-items-center`}><section className={`${card} max-w-lg text-center`}><h1 className="text-2xl font-bold text-ink">Aún no hay datos para este puesto</h1><p className="mt-2 text-sm text-ink-2">Prueba con otro título o vuelve a explorar los sueldos de muestra.</p><Link to="/sueldos" className="mt-5 inline-flex items-center gap-2 font-semibold text-green-700"><ArrowLeft className="h-4 w-4" /> Explorar sueldos</Link></section></main>;
  return <main className={shell}><div className="mx-auto max-w-4xl"><Link to="/sueldos" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2 hover:text-green-700"><ArrowLeft className="h-4 w-4" /> Todos los puestos</Link>
    <header className={`${card} mt-4`}><p className="text-sm font-semibold text-green-700">Sueldo mensual de muestra</p><h1 className="mt-1 text-3xl font-bold text-ink">{role}{company ? ` en ${company.name}` : ''}</h1><p className="mt-4 text-4xl font-bold text-ink">{money(average)} <span className="text-base font-normal text-ink-2">promedio total</span></p><p className="mt-2 text-sm text-ink-2">{salaries.length} reportes ficticios · MXN antes de impuestos</p></header>
    <h2 className="mt-7 text-xl font-bold text-ink">Reportes de ejemplo</h2><div className="mt-3 space-y-3">{salaries.map((item) => <article key={item.id} className={`${card} flex flex-wrap items-start justify-between gap-3`}><div><h3 className="font-semibold text-ink">{item.companyName ?? 'Empresa de muestra'}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2"><MapPin className="h-4 w-4" />{item.location} · {item.yearsExp} años de experiencia</p></div><div className="text-right"><p className="font-bold text-ink">{money(item.basePay + item.extraPay)} / mes</p><p className="mt-1 text-xs text-ink-3">Base {money(item.basePay)} + extras {money(item.extraPay)}</p></div></article>)}</div>
    <p className="mt-5 text-xs text-ink-3">Cifras únicamente ilustrativas; no deben usarse como referencia de compensación real.</p>
  </div></main>;
}

export function SalaryFormPage() {
  const [submitted, setSubmitted] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSubmitted(true); }
  return <main className={shell}><div className="mx-auto max-w-2xl"><Link to="/sueldos" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-ink-2"><ArrowLeft className="h-4 w-4" /> Volver a sueldos</Link>
    <section className={`${card} mt-4`}>{submitted ? <div role="status" className="py-5 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-mint-50 text-xl font-bold text-green-700">✓</div><h1 className="mt-4 text-2xl font-bold text-ink">Gracias por colaborar</h1><p className="mt-2 text-sm text-ink-2">Es una demostración: los datos no se enviaron ni se guardaron.</p><Link to="/sueldos" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-5 font-semibold text-white">Volver a sueldos</Link></div> : <><p className="text-sm font-semibold text-green-700">Aporta una referencia</p><h1 className="mt-1 text-2xl font-bold text-ink">Comparte un sueldo</h1><p className="mt-2 text-sm text-ink-2">Usa solo cifras aproximadas. Este formulario de prueba no guarda información.</p>
      <form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-sm font-semibold text-ink">Puesto<input name="jobTitle" required maxLength={100} className={input} /></label><label className="block text-sm font-semibold text-ink">Empresa (opcional)<input name="company" maxLength={100} className={input} /></label><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-ink">Ubicación<input name="location" required maxLength={100} className={input} /></label><label className="block text-sm font-semibold text-ink">Experiencia<select name="experience" className={input}><option>0-2 años</option><option>3-5 años</option><option>Más de 5 años</option></select></label></div><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-ink">Sueldo base mensual (MXN)<input name="basePay" type="number" min="1" required className={input} /></label><label className="block text-sm font-semibold text-ink">Prestaciones/bonos mensuales<input name="extraPay" type="number" min="0" defaultValue="0" required className={input} /></label></div><label className="flex items-start gap-2 text-sm text-ink-2"><input required type="checkbox" className="mt-1 accent-green-700" />Confirmo que las cifras son aproximadas y no incluyen datos personales.</label><button className={`${button} w-full`} type="submit">Enviar reporte de demostración</button></form></>}</section>
  </div></main>;
}
