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
          Proyecto acad&eacute;mico de demostraci&oacute;n &middot; Actualizado el 30 de noviembre de 2026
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
          <li>Al crear una cuenta, Jobly recibe nombre, correo electr&oacute;nico y contrase&ntilde;a mediante su API. La contrase&ntilde;a se procesa con un algoritmo de hash adaptativo antes de guardarse; no se conserva en texto legible. Al iniciar sesi&oacute;n, la contrase&ntilde;a se compara con ese hash.</li>
          <li>El perfil puede guardar titular, resumen, tel&eacute;fono opcional, habilidades, experiencia y educaci&oacute;n. Al enviar una postulaci&oacute;n interna, Identity comparte el CV con Jobs para guardar una copia asociada a esa candidatura; tambi&eacute;n se conserva el correo de la cuenta y una carta opcional. Estos datos no se muestran p&uacute;blicamente ni se entregan actualmente a empresas. Jobly no almacena archivos PDF en esta etapa.</li>
          <li>Las vacantes guardadas se asocian a la cuenta y se almacenan en MySQL para que puedan consultarse en distintos dispositivos.</li>
          <li>La interfaz carga las fuentes Inter y Manrope desde Google Fonts. Para atender esa solicitud, el navegador se conecta a <code className="rounded bg-field px-1.5 py-0.5 text-sm">fonts.googleapis.com</code> y <code className="rounded bg-field px-1.5 py-0.5 text-sm">fonts.gstatic.com</code>, que podr&iacute;an recibir datos t&eacute;cnicos de conexi&oacute;n. Consulta la <a className="font-semibold text-[#0A7A33] underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">pol&iacute;tica de privacidad de Google</a>.</li>
          <li>Los datos de vacantes, empresas, rese&ntilde;as, sueldos y entrevistas que muestra la aplicaci&oacute;n son datos de muestra, no informaci&oacute;n enviada por personas usuarias.</li>
        </ul>
        <p className="mt-3">El prototipo no solicita intencionalmente datos personales sensibles.</p>
      </Section>

      <Section title="3. Finalidades y consentimiento">
        <p>El nombre y el correo se usan para administrar la cuenta; la contrase&ntilde;a verifica el acceso. El perfil guarda el CV estructurado. Al postularse, el correo de la cuenta funciona como contacto principal, el tel&eacute;fono es opcional y Jobs conserva un snapshot del CV y la carta opcional. El registro requiere aceptar este aviso y los T&eacute;rminos. Las vacantes guardadas y postulaciones se asocian a la cuenta y se almacenan en MySQL. El registro, el acceso y la recuperaci&oacute;n se comunican con Identity; el acceso con Google sigue sin estar habilitado.</p>
      </Section>

      <Section title="4. Transferencias y proveedores">
        <p>Los datos de cuenta se transmiten al API Gateway y a Identity; las postulaciones se transmiten a Jobs. Ambos servicios guardan los datos necesarios en la base MySQL del proyecto. La contrase&ntilde;a se guarda como hash y la sesi&oacute;n utiliza una cookie HttpOnly; MySQL conserva solo el hash del identificador de sesi&oacute;n. Los correos de recuperaci&oacute;n se capturan localmente en Mailpit para desarrollo y no se env&iacute;an a una direcci&oacute;n externa. La solicitud de fuentes web se dirige a Google Fonts, como se explica arriba. Este proyecto acad&eacute;mico no est&aacute; desplegado como servicio comercial.</p>
      </Section>

      <Section title="5. Conservaci&oacute;n y opciones para limitar el uso">
        <p>La cuenta, el CV y las postulaciones con su snapshot permanecen en la base del prototipo hasta que el equipo elimine los datos o atienda una solicitud de cancelaci&oacute;n. Actualizar el CV no cambia snapshots de postulaciones anteriores. La sesi&oacute;n vence a los siete d&iacute;as o puede cerrarse desde el men&uacute; de cuenta. Los tokens de restablecimiento vencen en veinte minutos y solo pueden usarse una vez. La persona usuaria puede solicitar acceso, rectificaci&oacute;n o cancelaci&oacute;n mediante el canal indicado en este aviso.</p>
      </Section>

      <Section title="6. Derechos ARCO y procedimiento de atenci&oacute;n">
        <p>La persona titular puede solicitar acceso, rectificaci&oacute;n, cancelaci&oacute;n u oposici&oacute;n (derechos ARCO) mediante el correo ilustrativo <a className="font-semibold text-[#0A7A33] underline" href={`mailto:${PROJECT_CONTACT}`}>{PROJECT_CONTACT}</a>. La solicitud debe indicar nombre y medio para recibir respuesta, el derecho que se desea ejercer y una descripci&oacute;n que permita localizar los datos. Solo se solicitar&aacute; informaci&oacute;n adicional para acreditar identidad cuando resulte necesario y por un medio adecuado.</p>
        <p className="mt-3">Conforme a la LFPDPPP vigente, el responsable comunica su determinaci&oacute;n en un m&aacute;ximo de veinte d&iacute;as y, si procede, la hace efectiva dentro de los quince d&iacute;as siguientes a la comunicaci&oacute;n; esos plazos pueden ampliarse una vez cuando se justifique. El ejercicio de los derechos es gratuito, salvo los costos permitidos por la ley.</p>
      </Section>

      <Section title="7. Seguridad y cambios al aviso">
        <p>El proyecto aplica medidas t&eacute;cnicas para proteger las credenciales y sesiones, como hash adaptativo de contrase&ntilde;as, tokens de sesi&oacute;n aleatorios guardados en forma de hash y cookies HttpOnly. Si cambia el tratamiento, se publicar&aacute; una nueva versi&oacute;n en esta p&aacute;gina y se informar&aacute; a las personas usuarias por el medio disponible antes de usar nuevas finalidades. Este texto toma como referencia la <a className="font-semibold text-[#0A7A33] underline" href="https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf" target="_blank" rel="noreferrer">Ley Federal de Protecci&oacute;n de Datos Personales en Posesi&oacute;n de los Particulares</a>.</p>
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
        <p>Jobly es un proyecto acad&eacute;mico y un prototipo escolar desarrollado por un equipo de estudiantes. No es una empresa ni ofrece actualmente un servicio comercial. Para esta maqueta, el equipo responsable y el canal institucional son ficticios y se detallan en el <Link to="/privacidad" className="font-semibold text-[#0A7A33] underline">Aviso de privacidad</Link>. El uso de las funciones de cuenta y postulaci&oacute;n se limita al prototipo; no formaliza una relaci&oacute;n comercial ni garantiza contacto por parte de las empresas de muestra.</p>
      </Section>

      <Section title="2. Alcance del prototipo">
        <p>Jobly muestra una propuesta de plataforma para explorar vacantes, empresas, sueldos, rese&ntilde;as y entrevistas. Las publicaciones y calificaciones son datos ficticios de muestra: no son ofertas verificadas, no implican respaldo de las empresas mencionadas y no deben usarse para tomar decisiones de empleo, financieras o personales.</p>
      </Section>

      <Section title="3. Cuentas, acceso y vacantes guardadas">
        <p>El registro, el inicio de sesi&oacute;n y la recuperaci&oacute;n de contrase&ntilde;a se conectan al backend local del prototipo. La recuperaci&oacute;n env&iacute;a un enlace a Mailpit, disponible solo durante el desarrollo en <code className="rounded bg-field px-1.5 py-0.5 text-sm">http://localhost:8025</code>; no se entrega a servicios de correo externos. El acceso con Google sigue siendo una demostraci&oacute;n visual. Las vacantes guardadas y las postulaciones internas se asocian a tu cuenta y se guardan en la base de datos del prototipo.</p>
      </Section>

      <Section title="4. Uso permitido">
        <p>Usa el prototipo de forma legal y respetuosa. No intentes interferir con su funcionamiento, obtener acceso no autorizado, suplantar identidades, distribuir c&oacute;digo malicioso ni cargar informaci&oacute;n personal o confidencial de otras personas. Puedes enviar postulaciones a vacantes internas de muestra; evita incluir datos sensibles o informaci&oacute;n confidencial. Las vacantes con enlace externo se atienden en el sitio de la empresa y no generan una postulaci&oacute;n en Jobly.</p>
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
        <p>S&iacute;. El registro, el inicio de sesi&oacute;n y la recuperaci&oacute;n funcionan contra el backend local del prototipo. Las contrase&ntilde;as se guardan como hashes y los correos de recuperaci&oacute;n se capturan en Mailpit en <code className="rounded bg-field px-1.5 py-0.5 text-sm">http://localhost:8025</code>. Usa una contrase&ntilde;a de prueba que no reutilices en otros sitios. El acceso con Google sigue sin estar conectado.</p>
      </Section>

      <Section title={<span>&iquest;C&oacute;mo envío una postulaci&oacute;n?</span>}>
        <p>Inicia sesi&oacute;n, crea tu CV en <Link to="/perfil" className="font-semibold text-[#0A7A33] underline">Mi perfil</Link> y vuelve a una vacante interna para registrar tu candidatura. Jobly guarda una copia del CV y puedes consultar el registro en <Link to="/guardados?tab=postulaciones" className="font-semibold text-[#0A7A33] underline">Mis postulaciones</Link>. El portal de empresas a&uacute;n no est&aacute; disponible, as&iacute; que registrar una candidatura no significa que la empresa haya recibido tu CV. Las vacantes externas te llevan al sitio indicado por la empresa.</p>
      </Section>

      <Section title={<span>&iquest;C&oacute;mo funcionan las vacantes guardadas?</span>}>
        <p>Se asocian a tu cuenta y se guardan en MySQL. Puedes quitarlas desde <Link to="/guardados" className="font-semibold text-[#0A7A33] underline">Empleos guardados</Link>.</p>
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
