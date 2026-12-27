import type { Metadata } from "next"
import { PublicLayout } from "@/components/layout/public-layout"
import { View, ViewHeader } from "@/components/layout/view"
import { PrivacySettingsTrigger } from "@/components/privacy/privacy-settings-trigger"
import { Notice } from "@/components/ui/notice"
import styles from "./privacy.module.css"

export const metadata: Metadata = {
  title: "Política de Privacidad y Cookies | Keepel",
  description:
    "Información sobre cómo Keepel trata los datos personales y utiliza cookies necesarias y analítica opcional.",
  alternates: {
    canonical: "/privacidad",
  },
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: "https://keepel.chemicaldev.com/privacidad",
    title: "Política de Privacidad y Cookies | Keepel",
    description: "Información sobre privacidad, protección de datos, cookies y analítica opcional en Keepel.",
  },
  robots: {
    index: true,
    follow: true,
  },
}

const sections = [
  ["responsable", "Responsable"],
  ["datos", "Datos tratados"],
  ["finalidades", "Finalidades y bases"],
  ["proveedores", "Proveedores y transferencias"],
  ["conservacion", "Conservación"],
  ["cookies", "Cookies"],
  ["derechos", "Tus derechos"],
  ["seguridad", "Seguridad y cambios"],
] as const

export default function PrivacyPage() {
  return (
    <PublicLayout>
      <View>
        <ViewHeader
          title="Política de Privacidad y Cookies"
          description="Explicamos de forma clara qué información trata Keepel, para qué la utiliza, durante cuánto tiempo la conserva y cómo puedes ejercer tus derechos."
        />
        <article className={styles.policy}>
          <dl className={styles.version}>
            <div>
              <dt>Versión</dt>
              <dd>1.0</dd>
            </div>
            <div>
              <dt>Vigente desde</dt>
              <dd>
                <time dateTime="2026-07-22">22 de julio de 2026</time>
              </dd>
            </div>
            <div>
              <dt>Última actualización</dt>
              <dd>
                <time dateTime="2026-12-24">24 de diciembre de 2026</time>
              </dd>
            </div>
          </dl>

          <nav aria-label="Índice de la política" className={styles.index}>
            <h2>Contenido</h2>
            <ol>
              {sections.map(([id, label], index) => (
                <li key={id}>
                  <a href={`#${id}`}>
                    {index + 1}. {label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className={styles.text}>
            <section id="responsable">
              <h2>1. Responsable y ámbito de la política</h2>
              <dl className={styles.controller}>
                <div>
                  <dt>Responsable del tratamiento</dt>
                  <dd>Alejandro Bayón Burgos</dd>
                </div>
                <div>
                  <dt>País</dt>
                  <dd>España</dd>
                </div>
                <div>
                  <dt>Contacto de privacidad</dt>
                  <dd>
                    <a href="mailto:privacidad@keepel.dev">privacidad@keepel.dev</a>
                  </dd>
                </div>
              </dl>
              <p>
                Esta política se aplica al sitio y a la aplicación Keepel. El servicio está dirigido a personas físicas
                de 18 años o más en España y en el Espacio Económico Europeo. Keepel no está diseñado para menores de
                edad.
              </p>
            </section>

            <section id="datos">
              <h2>2. Qué datos tratamos</h2>
              <ul>
                <li>
                  <strong>Cuenta y autenticación:</strong> nombre, correo electrónico, identificador interno, proveedor
                  de acceso y fechas relacionadas con la cuenta. Si utilizas contraseña, Keepel solo guarda un hash
                  irreversible para autenticarte; nunca la almacena en texto legible.
                </li>
                <li>
                  <strong>Acceso con Google:</strong> identificador de Google, nombre y correo asociados a los permisos
                  básicos <code>openid</code>, <code>email</code> y <code>profile</code>. Google puede incluir otros
                  campos básicos del perfil, como imagen o configuración regional, aunque Keepel utiliza actualmente el
                  nombre, el correo y el identificador para el acceso.
                </li>
                <li>
                  <strong>Vehículos:</strong> marca, modelo, año, color, kilometraje, con el día en que cambia, y,
                  cuando los facilites, matrícula y VIN.
                </li>
                <li>
                  <strong>Mantenimiento:</strong> tipos de servicio, fechas, kilometraje, costes, descripciones, notas y
                  servicios programados.
                </li>
                <li>
                  <strong>Seguridad y funcionamiento:</strong> dirección IP, fecha, ruta solicitada, errores y otros
                  datos técnicos limitados presentes en registros del servidor o utilizados para prevenir abusos.
                </li>
                <li>
                  <strong>Preferencia de privacidad:</strong> decisión sobre analítica, versión de la política y fecha
                  de la elección, guardadas en una cookie firmada.
                </li>
                <li>
                  <strong>Analítica opcional:</strong> únicamente contadores anónimos de accesos y cierres de sesión
                  completados, sin perfiles ni propiedades personales.
                </li>
              </ul>
              <Notice tone="warn">
                Utiliza los campos de descripción y notas solo para información necesaria del vehículo. No introduzcas
                datos sensibles, categorías especiales de datos ni información personal de terceras personas.
              </Notice>
            </section>

            <section id="finalidades">
              <h2>3. Finalidades y bases jurídicas</h2>
              <div className={styles.table}>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Finalidad</th>
                      <th scope="col">Base jurídica</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Crear y gestionar la cuenta y prestar las funciones solicitadas.</td>
                      <td>Ejecución del servicio solicitado y medidas precontractuales.</td>
                    </tr>
                    <tr>
                      <td>Autenticar, mantener sesiones y enviar correos de cuenta.</td>
                      <td>Ejecución del servicio y seguridad de la cuenta.</td>
                    </tr>
                    <tr>
                      <td>Prevenir fraude, abuso e intentos automatizados.</td>
                      <td>Interés legítimo en proteger a las personas usuarias y el servicio.</td>
                    </tr>
                    <tr>
                      <td>Atender derechos, reclamaciones y obligaciones legales.</td>
                      <td>Cumplimiento de obligaciones legales.</td>
                    </tr>
                    <tr>
                      <td>Obtener estadísticas anónimas y mínimas para mejorar Keepel.</td>
                      <td>Tu consentimiento, que puedes retirar en cualquier momento.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                Keepel no vende datos personales, no muestra publicidad personalizada, no elabora perfiles comerciales,
                no utiliza tus datos para entrenar modelos de inteligencia artificial y no los facilita a talleres,
                aseguradoras o socios comerciales.
              </p>
            </section>

            <section id="proveedores">
              <h2>4. Proveedores, destinatarios y transferencias</h2>
              <p>
                Solo acceden a datos los proveedores necesarios para operar Keepel y las autoridades cuando exista una
                obligación legal válida. Los principales servicios son:
              </p>
              <ul>
                <li>
                  <strong>Infraestructura propia en España:</strong> aplicación, autenticación, base de datos y
                  registros técnicos.
                </li>
                <li>
                  <strong>Proveedor de correo transaccional:</strong> recibe tu nombre y tu correo electrónico
                  únicamente para enviarte el mensaje de confirmación de la cuenta y, si lo pides, el enlace para
                  cambiar la contraseña.
                </li>
                <li>
                  <strong>Upstash, Frankfurt:</strong> limitación de intentos. Recibe identificadores protegidos
                  mediante HMAC, no el correo o la IP en formato legible. Consulta su{" "}
                  <a href="https://upstash.com/trust/dpa.pdf">DPA</a>.
                </li>
                <li>
                  <strong>OpenPanel autogestionado en España:</strong> recibe exclusivamente eventos anónimos y sin
                  propiedades después del consentimiento.
                </li>
                <li>
                  <strong>Cloudflare:</strong> DNS, entrega, protección perimetral y mitigación de amenazas. Consulta su{" "}
                  <a href="https://www.cloudflare.com/cloudflare-customer-dpa/">DPA</a>.
                </li>
                <li>
                  <strong>Google Ireland Limited:</strong> autenticación opcional con Google, que también trata
                  información conforme a su <a href="https://policies.google.com/privacy">política de privacidad</a>.
                </li>
              </ul>
              <p>
                Aunque los datos de limitación de intentos de Upstash se alojan en Frankfurt, este proveedor, Cloudflare
                o sus subencargados pueden realizar tratamientos fuera del EEE. Cuando corresponde, se utilizan
                decisiones de adecuación, cláusulas contractuales tipo y medidas complementarias. La ubicación principal
                en la UE no implica que toda operación técnica ocurra exclusivamente dentro del EEE.
              </p>
            </section>

            <section id="conservacion">
              <h2>5. Cuánto tiempo conservamos los datos</h2>
              <ul>
                <li>Cuenta, vehículos y mantenimiento: mientras la cuenta permanezca activa.</li>
                <li>Solicitud verificada de supresión: eliminación de los sistemas activos en un máximo de 30 días.</li>
                <li>Copias de seguridad: desaparición dentro de su ciclo ordinario, con un máximo de 90 días.</li>
                <li>Registros técnicos y de seguridad del servidor: máximo de 30 días.</li>
                <li>
                  Claves operativas antiabuso: durante el periodo técnico necesario para aplicar límites de 60 segundos
                  o una hora.
                </li>
                <li>Eventos analíticos anónimos: máximo de 13 meses.</li>
                <li>Preferencia de analítica: 12 meses, salvo que la cambies antes.</li>
                <li>
                  Datos necesarios para cumplir una obligación legal: durante el plazo exigido por la norma aplicable.
                </li>
              </ul>
            </section>

            <section id="cookies">
              <h2>6. Cookies y tecnologías similares</h2>
              <p>
                Las cookies necesarias funcionan sin consentimiento porque permiten prestar y proteger el servicio. La
                analítica permanece desactivada hasta que la aceptas expresamente.
              </p>
              <p>
                Para comprobar operaciones de datos pendientes después de recargar, esta pestaña conserva temporalmente
                su referencia y los valores enviados en sessionStorage, separados por cuenta. Se eliminan al confirmar
                el resultado o el rechazo de la operación, o al cerrar la pestaña.
              </p>
              <div className={styles.table} tabIndex={0} role="region" aria-label="Cookies que utiliza Keepel">
                <table className={styles.cookies}>
                  <thead>
                    <tr>
                      <th scope="col">Cookie o patrón</th>
                      <th scope="col">Finalidad</th>
                      <th scope="col">Duración máxima</th>
                      <th scope="col">Tipo</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <code>keepel_privacy_consent</code>
                      </td>
                      <td>Guardar una elección firmada sobre analítica.</td>
                      <td>12 meses</td>
                      <td>Necesaria, propia</td>
                    </tr>
                    <tr>
                      <td>
                        <code>keepel_theme</code>
                      </td>
                      <td>Recordar el tema claro u oscuro. Solo se crea si eliges uno; no identifica a nadie.</td>
                      <td>12 meses; se elimina al volver al tema del sistema</td>
                      <td>Necesaria, propia</td>
                    </tr>
                    <tr>
                      <td>
                        <code>[__Secure-]keepel.session_token</code>
                      </td>
                      <td>Mantener la sesión autenticada. Solo contiene una referencia opaca y firmada a la sesión.</td>
                      <td>30 días desde la última renovación; se elimina al cerrar sesión</td>
                      <td>Necesaria, propia</td>
                    </tr>
                    <tr>
                      <td>
                        <code>[__Secure-]keepel.oauth_state</code>
                      </td>
                      <td>Proteger el intercambio PKCE durante el acceso con Google.</td>
                      <td>10 minutos; se elimina al completar el flujo</td>
                      <td>Necesaria, propia</td>
                    </tr>
                    <tr>
                      <td>Cookies condicionales de Cloudflare</td>
                      <td>Superar desafíos de seguridad o mitigar tráfico malicioso cuando se activen.</td>
                      <td>Según el desafío y la configuración de seguridad aplicada</td>
                      <td>Necesaria, Cloudflare</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                OpenPanel no carga scripts en tu navegador, no crea cookies analíticas y no recibe la dirección IP ni el
                agente de usuario del visitante. Keepel envía desde su servidor únicamente el nombre de una acción
                completada y permitida.
              </p>
              <PrivacySettingsTrigger variant="secondary">Cambiar preferencias de privacidad</PrivacySettingsTrigger>
            </section>

            <section id="derechos">
              <h2>7. Tus derechos</h2>
              <p>
                Puedes solicitar acceso, rectificación, supresión, limitación, oposición y portabilidad, así como
                retirar tu consentimiento de analítica. La retirada no afecta a la licitud del tratamiento realizado
                antes de retirarlo.
              </p>
              <p>
                Escribe desde el correo asociado a tu cuenta a{" "}
                <a href="mailto:privacidad@keepel.dev">privacidad@keepel.dev</a>. Solo pediremos información adicional
                si existen dudas razonables sobre tu identidad. Las exportaciones se preparan manualmente en JSON o CSV
                y se entregan mediante un canal seguro. Respondemos normalmente dentro de un mes; ese plazo puede
                ampliarse en los casos permitidos por el RGPD.
              </p>
              <p>
                También puedes presentar una reclamación ante la{" "}
                <a href="https://www.aepd.es/">Agencia Española de Protección de Datos</a>.
              </p>
            </section>

            <section id="seguridad">
              <h2>8. Seguridad, cambios y contacto</h2>
              <p>
                Aplicamos autenticación, conexiones HTTPS, controles de acceso por cuenta, políticas de seguridad a
                nivel de fila, minimización de datos y limitación de intentos. Ninguna medida elimina por completo el
                riesgo, por lo que revisamos y mejoramos las protecciones de forma continua.
              </p>
              <p>
                Si esta política cambia de forma sustancial, actualizaremos la versión y la fecha y avisaremos mediante
                correo y un aviso dentro de Keepel antes o al entrar en vigor. Los cambios menores pueden comunicarse
                mediante la actualización de esta página.
              </p>
              <p>
                Para cualquier consulta de privacidad, escribe a{" "}
                <a href="mailto:privacidad@keepel.dev">privacidad@keepel.dev</a>.
              </p>
            </section>
          </div>
        </article>
      </View>
    </PublicLayout>
  )
}
