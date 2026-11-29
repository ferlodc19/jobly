import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

const PROJECT_CONTACT = 'privacidad@jobly.example';
const SUPPORT_CONTACT = 'soporte@jobly.example';

function InformationLayout({
  eyebrow,
  title,
  children,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-field px-4 py-10 sm:px-6 lg:px-16">
      <article className="mx-auto max-w-3xl rounded-xl border border-line bg-white p-6 shadow-card sm:p-10">
        <p className="text-sm font-semibold text-[#0A7A33]">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#181A1D]">{title}</h1>
        <p className="mt-2 text-sm text-ink-3">
          Proyecto acad&eacute;mico de demostraci&oacute;n &middot; Actualizado el 28 de noviembre de 2026
        </p>
        <div className="mt-8 space-y-7 text-[15px] leading-7 text-[#181A1D]">{children}</div>
        <Link to="/" className="mt-9 inline-flex min-h-10 items-center font-semibold text-[#0A7A33] hover:underline">
          Volver al inicio
        </Link>
      </article>
    </main>
  );
}

function Section({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold text-[#181A1D]">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function FictionalDataNotice() {
  return (
    <aside className="rounded-lg border border-line border-l-4 border-l-[#0A7A33] bg-field p-4 text-sm leading-6 text-ink-2">
      <strong className="text-[#181A1D]">Proyecto acad&eacute;mico Jobly.</strong> Para esta versi&oacute;n, el equipo se identifica de manera ilustrativa como parte del Instituto Acad&eacute;mico Horizonte. El domicilio y los correos que aparecen en esta maqueta son ficticios; el dominio <code>.example</code> est&aacute; reservado para ejemplos. Jobly no se presenta como una empresa mercantil.
    </aside>
  );
}

export function PrivacyPage() {
  return (
    <InformationLayout
      eyebrow={<span>Informaci&oacute;n legal</span>}
      title="Aviso de privacidad integral"
    >
      <FictionalDataNotice />

      <Section title="1. Responsable del tratamiento">
        <p>
          Responsable institucional de esta maqueta: <strong>Equipo acad&eacute;mico del proyecto Jobly</strong>, Instituto Acad&eacute;mico Horizonte (instituci&oacute;n ficticia para el prototipo). Domicilio ilustrativo: Av. Campus Digital 100, Col. Innovaci&oacute;n Acad&eacute;mica, C.P. 00000, Ciudad de M&eacute;xico, M&eacute;xico. Contacto de privacidad: <a className="font-semibold text-[#0A7A33] underline" href={`mailto:${PROJECT_CONTACT}`}>{PROJECT_CONTACT}</a>.
        </p>
      </Section>

      <Section title="2. Datos personales tratados">
        <p>En la versi&oacute;n prototipo que describe este aviso:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6">
          <li>La pantalla de acceso muestra campos de nombre, correo y contrase&ntilde;a. El formulario no env&iacute;a esos valores a un servidor ni los guarda; el inicio de sesi&oacute;n, el registro y la recuperaci&oacute;n de contrase&ntilde;a no est&aacute;n conectados.</li>
          <li>Las vacantes guardadas se representan mediante identificadores de ejemplo en el almacenamiento local del navegador, bajo la clave <code className="rounded bg-field px-1.5 py-0.5 text-sm">jobly_saved_job_ids</code>. La lista permanece en ese navegador hasta que se quite una vacante o se borren los datos del sitio.</li>
          <li>La interfaz carga las fuentes Inter y Manrope desde Google Fonts. Para atender esa solicitud, el navegador se conecta a <code className="rounded bg-field px-1.5 py-0.5 text-sm">fonts.googleapis.com</code> y <code className="rounded bg-field px-1.5 py-0.5 text-sm">fonts.gstatic.com</code>, que podr&iacute;an recibir datos t&eacute;cnicos de conexi&oacute;n. Consulta la <a className="font-semibold text-[#0A7A33] underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">pol&iacute;tica de privacidad de Google</a>.</li>
          <li>Los datos de vacantes, empresas, rese&ntilde;as, sueldos y entrevistas que muestra la aplicaci&oacute;n son datos de muestra, no informaci&oacute;n enviada por personas usuarias.</li>
        </ul>
        <p className="mt-3">El prototipo no solicita intencionalmente datos personales sensibles.</p>
      </Section>

      <Section title="3. Finalidades y consentimiento">
        <p>El almacenamiento local se usa para recordar las vacantes que se guardan en el mismo navegador. Los campos de acceso y registro sirven solo para demostrar la interfaz: no se usan para crear cuentas ni para enviar mensajes. Si en una versi&oacute;n futura se conectan cuentas, postulaciones, anal&iacute;ticas u otras funciones, este aviso deber&aacute; actualizarse y mostrarse antes de recabar datos para esas finalidades.</p>
      </Section>

      <Section title="4. Transferencias y proveedores">
        <p>El prototipo no transmite a Jobly los datos escritos en el formulario ni la lista local de vacantes. La solicitud de fuentes web se dirige a Google Fonts, como se explica arriba. La infraestructura de alojamiento puede generar registros t&eacute;cnicos de acceso seg&uacute;n su configuraci&oacute;n; el proveedor y sus condiciones deber&aacute;n identificarse antes de un despliegue p&uacute;blico.</p>
      </Section>

      <Section title="5. Conservaci&oacute;n y opciones para limitar el uso">
        <p>La lista de vacantes guardadas se conserva en el navegador hasta que la persona la elimine desde la interfaz o borre el almacenamiento del sitio. Los datos escritos en los campos de acceso no se conservan por esta aplicaci&oacute;n. La persona usuaria puede bloquear la carga de fuentes externas desde su navegador; la tipograf&iacute;a alternativa del sistema seguir&aacute; disponible.</p>
      </Section>

      <Section title="6. Derechos ARCO y procedimiento de atenci&oacute;n">
        <p>La persona titular puede solicitar acceso, rectificaci&oacute;n, cancelaci&oacute;n u oposici&oacute;n (derechos ARCO) mediante el correo ilustrativo <a className="font-semibold text-[#0A7A33] underline" href={`mailto:${PROJECT_CONTACT}`}>{PROJECT_CONTACT}</a>. La solicitud debe indicar nombre y medio para recibir respuesta, el derecho que se desea ejercer y una descripci&oacute;n que permita localizar los datos. Solo se solicitar&aacute; informaci&oacute;n adicional para acreditar identidad cuando resulte necesario y por un medio adecuado.</p>
        <p className="mt-3">Conforme a la LFPDPPP vigente, el responsable comunica su determinaci&oacute;n en un m&aacute;ximo de veinte d&iacute;as y, si procede, la hace efectiva dentro de los quince d&iacute;as siguientes a la comunicaci&oacute;n; esos plazos pueden ampliarse una vez cuando se justifique. El ejercicio de los derechos es gratuito, salvo los costos permitidos por la ley.</p>
      </Section>

      <Section title="7. Seguridad y cambios al aviso">
        <p>El proyecto aplicar&aacute; medidas razonables para proteger los datos que llegue a tratar. Si cambia el tratamiento, se publicar&aacute; una nueva versi&oacute;n en esta p&aacute;gina y se informar&aacute; a las personas usuarias por el medio disponible antes de usar nuevas finalidades. Este texto toma como referencia la <a className="font-semibold text-[#0A7A33] underline" href="https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf" target="_blank" rel="noreferrer">Ley Federal de Protecci&oacute;n de Datos Personales en Posesi&oacute;n de los Particulares</a>.</p>
      </Section>
    </InformationLayout>
  );
}

export function TermsPage() {
  return (
    <InformationLayout
      eyebrow={<span>Informaci&oacute;n legal</span>}
      title={<span>T&eacute;rminos y condiciones</span>}
    >
      <FictionalDataNotice />

      <Section title="1. Identificaci&oacute;n y aceptaci&oacute;n">
        <p>Jobly es un proyecto acad&eacute;mico y un prototipo escolar desarrollado por un equipo de estudiantes. No es una empresa ni ofrece actualmente un servicio comercial. Para esta maqueta, el equipo responsable y el canal institucional son ficticios y se detallan en el <Link to="/privacidad" className="font-semibold text-[#0A7A33] underline">Aviso de privacidad</Link>. Al navegar por el prototipo aceptas estas condiciones de demostraci&oacute;n; no se crea una cuenta ni se formaliza una relaci&oacute;n comercial.</p>
      </Section>

      <Section title="2. Alcance del prototipo">
        <p>Jobly muestra una propuesta de plataforma para explorar vacantes, empresas, sueldos, rese&ntilde;as y entrevistas. Las publicaciones y calificaciones son datos ficticios de muestra: no son ofertas verificadas, no implican respaldo de las empresas mencionadas y no deben usarse para tomar decisiones de empleo, financieras o personales.</p>
      </Section>

      <Section title="3. Cuentas, acceso y vacantes guardadas">
        <p>El inicio de sesi&oacute;n, el registro, la recuperaci&oacute;n de contrase&ntilde;a y el acceso con Google son demostraciones visuales que no est&aacute;n conectadas a un servicio de cuentas. No introduzcas contrase&ntilde;as reales. Las vacantes guardadas se almacenan solo en el navegador actual y pueden desaparecer si se borran los datos del sitio.</p>
      </Section>

      <Section title="4. Uso permitido">
        <p>Usa el prototipo de forma legal y respetuosa. No intentes interferir con su funcionamiento, obtener acceso no autorizado, suplantar identidades, distribuir c&oacute;digo malicioso ni cargar informaci&oacute;n personal o confidencial de otras personas. Las funciones para publicar contenido, postularse o contactar empresas a&uacute;n no est&aacute;n disponibles.</p>
      </Section>

      <Section title="5. Materiales y enlaces de terceros">
        <p>Los nombres, marcas y referencias a empresas se incluyen como ejemplos de interfaz y pertenecen a sus respectivos titulares. Las fuentes tipogr&aacute;ficas se solicitan a Google Fonts y su uso tambi&eacute;n est&aacute; sujeto a las condiciones del proveedor. No se concede por estos t&eacute;rminos una licencia sobre marcas o materiales de terceros.</p>
      </Section>

      <Section title="6. Disponibilidad y cambios">
        <p>El prototipo se proporciona con fines de demostraci&oacute;n acad&eacute;mica, puede cambiar o dejar de estar disponible durante su desarrollo y no garantiza exactitud, continuidad ni disponibilidad de vacantes. Antes de habilitar funciones reales, el equipo publicar&aacute; condiciones revisadas con la identidad y los medios de contacto institucionales correspondientes.</p>
      </Section>

      <Section title="7. Contacto">
        <p>Para comentarios sobre la maqueta, escribe al canal ilustrativo del equipo: <a className="font-semibold text-[#0A7A33] underline" href={`mailto:${SUPPORT_CONTACT}`}>{SUPPORT_CONTACT}</a>. Es un correo ficticio de ejemplo y no recibe mensajes. Consulta tambi&eacute;n <Link to="/ayuda" className="font-semibold text-[#0A7A33] underline">Ayuda</Link>.</p>
      </Section>
    </InformationLayout>
  );
}

export function HelpPage() {
  return (
    <InformationLayout eyebrow="Centro de ayuda" title="Ayuda">
      <FictionalDataNotice />

      <Section title={<span>&iquest;Puedo iniciar sesi&oacute;n o crear una cuenta?</span>}>
        <p>Todav&iacute;a no. La pantalla <Link to="/acceso" className="font-semibold text-[#0A7A33] underline">Acceso</Link> es una demostraci&oacute;n visual; no env&iacute;a ni guarda las credenciales que escribas. No uses una contrase&ntilde;a real.</p>
      </Section>

      <Section title={<span>&iquest;C&oacute;mo funcionan las vacantes guardadas?</span>}>
        <p>Se guardan en el almacenamiento local de este navegador. Puedes quitarlas desde <Link to="/guardados" className="font-semibold text-[#0A7A33] underline">Empleos guardados</Link>. Si borras los datos del sitio, tambi&eacute;n se borrar&aacute; esa lista.</p>
      </Section>

      <Section title={<span>&iquest;Las vacantes y empresas son reales?</span>}>
        <p>No necesariamente. El prototipo usa contenido de muestra y no verifica ofertas ni perfiles de empresas.</p>
      </Section>

      <Section title={<span>&iquest;C&oacute;mo contacto al equipo?</span>}>
        <p>El proyecto no tiene un canal institucional de soporte configurado. El correo que se muestra en esta maqueta, <a className="font-semibold text-[#0A7A33] underline" href={`mailto:${SUPPORT_CONTACT}`}>{SUPPORT_CONTACT}</a>, es ficticio y no recibe mensajes. No env&iacute;es datos personales a trav&eacute;s de esta demostraci&oacute;n.</p>
      </Section>
    </InformationLayout>
  );
}
