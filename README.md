# 🚗 Keepel

<p align="center">
  <strong>Sistema completo de gestión de mantenimiento automotriz</strong>
</p>

<p align="center">
  Una aplicación web moderna y completa para gestionar el mantenimiento de vehículos, construida con Next.js, CSS nativo, PostgreSQL y Better Auth.
</p>

<p align="center">
  <a href="#demo">Ver Demo</a> •
  <a href="#características">Características</a> •
  <a href="#arquitectura">Arquitectura</a> •
  <a href="#instalación">Instalación</a> •
  <a href="#documentación">Documentación</a> •
  <a href="#contribuir">Contribuir</a>
</p>

---

[![Next.js](https://img.shields.io/badge/Next.js-16.2.9-black?logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue?logo=react&logoColor=white)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Better Auth](https://img.shields.io/badge/Better_Auth-1.7-black)](https://www.better-auth.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## 🎯 Características Destacadas

### 🔐 Autenticación Server-Authoritative

Keepel mantiene la sesión y los comandos de autenticación en el servidor:

- ✅ **Proyección Tipada**: El navegador recibe solo `AuthState` y `CurrentUser`
- ✅ **Comandos en el Servidor**: Login, registro, OAuth y logout no exponen tokens al cliente
- ✅ **Sincronización Cross-Tab**: BroadcastChannel transmite únicamente invalidaciones semánticas
- ✅ **Proxy con Sesión Verificada**: Cada navegación comprueba la sesión en la base de datos
- ✅ **Sin Base de Datos en el Navegador**: Los datos privados pasan por una única Data API del servidor (`/api/data`)

## 📸 Demo

> 🚧 **Nota**: Las capturas de pantalla serán agregadas próximamente

## ✨ Características

<table>
<tr>
<td>

### 🚙 **Gestión de Vehículos**

- Registro completo de vehículos
- Información detallada (marca, modelo, año, VIN)
- Control de kilometraje
- Edición y eliminación segura

</td>
<td>

### 📅 **Programación de Servicios**

- Recordatorios de mantenimiento
- Programación de servicios futuros
- Previsiones por fecha o kilometraje, con resolución explícita

</td>
</tr>
<tr>
<td>

### 💰 **Control de Gastos**

- Seguimiento de costos detallado
- Análisis de gastos por período
- Reportes financieros
- Gráficos y estadísticas

</td>
<td>

### 📋 **Historial Completo**

- Registro detallado de servicios
- Notas y observaciones

</td>
</tr>
<tr>
<td>

### 📊 **Dashboard Intuitivo**

- Vista general centralizada
- Estadísticas en tiempo real
- Próximos mantenimientos
- Actividad reciente

</td>
<td>

### 🔐 **Seguridad Avanzada**

- Autenticación propia con Better Auth
- Protección de rutas
- Row Level Security (RLS)
- Sesiones seguras

</td>
</tr>
</table>

### 🎨 **Experiencia de Usuario**

- 📱 **Responsive Design**: Funciona perfectamente en móviles, tablets y desktop
- 🌙 **Modo Oscuro**: Tema adaptable según preferencias del usuario
- ♿ **Accesibilidad**: Cumple con estándares WCAG
- ⚡ **Rendimiento**: Optimizado para carga rápida
- 🌐 **Responsive**: Diseño adaptativo para cualquier dispositivo

## 🛠️ Stack Tecnológico

<div align="center">

|                                          Frontend                                          |                                        Backend & Database                                        |                                       Tools & Utilities                                       |
| :----------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------: |
| ![Next.js](https://img.shields.io/badge/Next.js-16.2.9-black?logo=next.js&logoColor=white) | ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&logoColor=white) | ![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript&logoColor=white) |
|      ![React](https://img.shields.io/badge/React-19-blue?logo=react&logoColor=white)       |               ![Better Auth](https://img.shields.io/badge/Auth-Better_Auth-black)                |                    ![Zod](https://img.shields.io/badge/Zod-Validation-red)                    |
|      ![CSS](https://img.shields.io/badge/CSS-Modules-663399?logo=css&logoColor=white)      |              ![Row Level Security](https://img.shields.io/badge/RLS-Enabled-green)               |                ![Lucide React](https://img.shields.io/badge/Lucide-Icons-blue)                |
|                                                                                            |               ![Data API](https://img.shields.io/badge/Data_API-Server_only-green)               |                                                                                               |

</div>

### Arquitectura

```mermaid
graph TD
    A[Next.js App Router] --> B[Server Components and Actions]
    A --> C[React Client Components]
    B --> D[Better Auth]
    D --> F[PostgreSQL 17]
    C --> G[Auth Projection]
    C --> H[Data API client]
    H --> L["POST /api/data"]
    L --> M["withUserTransaction (role authenticated)"]
    M --> F
    F --> I[Row Level Security]
    J[Next.js Proxy] --> D
    K[Semantic Invalidation] --> G
```

### Flujo de Autenticación

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant ServerAction
    participant BetterAuth
    participant Projection
    participant OtherTabs

    User->>UI: Login
    UI->>ServerAction: loginAction(credentials)
    ServerAction->>BetterAuth: auth.api.signInEmail()
    BetterAuth-->>ServerAction: HttpOnly session cookie
    ServerAction-->>UI: Typed result without session data
    UI->>Projection: Invalidate and refresh
    Projection->>OtherTabs: auth-invalidated
    UI->>UI: Render server-projected CurrentUser
```

### Características Técnicas

- **🏗️ App Router**: Utilizando el App Router de Next.js 16
- **🎨 Design System**: Componentes propios en CSS nativo (ADR 0006)
- **🔄 Datos coherentes**: Mutaciones confirmadas, invalidación y reintento explícito
- **🔐 Auth Server-Authoritative**: Comandos y validación de sesión en el servidor
- **💾 Proyección de Sesión**: Identidad mínima y tipada para la interfaz
- **🔗 Cross-Tab Sync**: Invalidación semántica de auth entre pestañas
- **🔒 Type Safety**: TypeScript en toda la aplicación
- **✅ Form Validation**: Validación con Zod en el servidor

## 📋 Requisitos Previos

Antes de comenzar, asegúrate de tener instalado:

| Requisito                                                                                        | Versión           | Enlace                                            |
| ------------------------------------------------------------------------------------------------ | ----------------- | ------------------------------------------------- |
| ![Node.js](https://img.shields.io/badge/Node.js-20.9+-green?logo=node.js&logoColor=white)        | 20.9.0 o superior | [Descargar](https://nodejs.org/)                  |
| ![bun](https://img.shields.io/badge/bun-Recomendado-orange?logo=bun&logoColor=white)             | 1.5.0 (CI)        | [Instalar](https://bun.com/docs/installation)     |
| ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791?logo=postgresql&logoColor=white) | 17 (o Docker)     | [Descargar](https://www.postgresql.org/download/) |

## 🚀 Instalación

### Método Rápido (Recomendado)

```bash
# 1. Clonar el repositorio
git clone https://github.com/devchemical/Keepel.git
cd Keepel

# 2. Instalar dependencias
bun install --frozen-lockfile

# 3. Configurar variables de entorno
cp .env.example .env.local
# Edita .env.local con tu Postgres local, BETTER_AUTH_SECRET y Upstash

# 4. Ejecutar la aplicación
bun dev
```

### Instalación Paso a Paso

<details>
<summary><strong>📖 Guía Detallada de Instalación</strong></summary>

#### 1. Clonar el Repositorio

```bash
git clone https://github.com/devchemical/Keepel.git
cd Keepel
```

#### 2. Instalar Dependencias

**Con bun (recomendado):**

```bash
bun install --frozen-lockfile
```

#### 3. Configurar Variables de Entorno

Copia `.env.example` a `.env.local` y configura, como mínimo:

```env
APP_BASE_URL=http://localhost:3000
DATABASE_URL=postgres://keepel_app:tu_password@localhost:5432/keepel
BETTER_AUTH_SECRET=un_secreto_aleatorio_de_al_menos_32_caracteres

UPSTASH_REDIS_REST_URL=tu_upstash_url
UPSTASH_REDIS_REST_TOKEN=tu_upstash_token
KEEPEL_RATE_LIMIT_HMAC_SECRET=un_secreto_independiente_de_al_menos_32_caracteres

KEEPEL_CONSENT_SIGNING_SECRET=otro_secreto_independiente_de_al_menos_32_caracteres
```

Opcionales: `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (URI de redirección autorizada:
`<APP_BASE_URL>/api/auth/callback/google`), SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASSWORD`, `EMAIL_FROM`; Resend, Brevo, Cloudflare Email Service…) y OpenPanel. Sin SMTP,
el entorno de desarrollo imprime los correos de verificación en la consola del servidor; en
producción es obligatorio.

`KEEPEL_PERSONAL_TOKEN_EMAILS` (opcional) nombra, separadas por comas, las cuentas que pueden crear tokens de
acceso para agentes en `/account/tokens`. Sin ella nadie puede y los tokens existentes dejan de funcionar. Véase el
[ADR 0007](docs/adr/0007-mcp-server-inside-the-application.md).

#### Conectar un agente (MCP)

`/api/mcp` es un servidor MCP (Streamable HTTP, sin sesiones) que se usa con uno de esos tokens. Por ejemplo, con
Claude Code:

```bash
claude mcp add --transport http keepel https://tu-dominio/api/mcp --header "Authorization: Bearer $KEEPEL_TOKEN"
```

| Herramienta               | Permiso  | Qué hace                                                                    |
| ------------------------- | -------- | --------------------------------------------------------------------------- |
| `listar_vehiculos`        | Leer     | Vehículos con su kilometraje; nunca la matrícula ni el VIN                  |
| `buscar_mantenimientos`   | Leer     | Historial por vehículo y tipo, en páginas                                   |
| `ver_previsiones`         | Leer     | Previsiones pendientes, ordenadas por urgencia                              |
| `registrar_mantenimiento` | Escribir | Guarda una visita con uno o varios trabajos y puede completar una previsión |
| `programar_prevision`     | Escribir | Crea una previsión por fecha, kilometraje o ambos                           |
| `actualizar_kilometraje`  | Escribir | Cambia el kilometraje de un vehículo y nada más de él                       |

Lo que devuelven las herramientas llega al proveedor del modelo que uses.

`KEEPEL_CONSENT_SIGNING_SECRET` es obligatorio y debe tener al menos 32 caracteres. Genera un valor aleatorio independiente para cada entorno (local, preview y producción), por ejemplo:

```bash
openssl rand -base64 32
```

Guarda el valor local en `.env.local` y los valores de preview/producción en el gestor de secretos de la plataforma de despliegue. No reutilices valores entre entornos ni guardes secretos generados en el repositorio. `bun run build`, `bun dev` y `bun start` fallan de forma explícita si esta variable falta o es demasiado corta.

Rotar el secreto invalida las preferencias firmadas anteriormente. Tras una rotación, el banner volverá a mostrarse y la analítica permanecerá desactivada hasta que la persona usuaria elija de nuevo.

Las credenciales de OpenPanel son exclusivamente de servidor.

#### 4. Configurar Base de Datos

Keepel necesita PostgreSQL 17. Aplica el esquema con el usuario propietario; la aplicación se
conecta después con el rol sin privilegios `keepel_app`:

```bash
MIGRATION_DATABASE_URL=postgres://propietario:password@localhost:5432/keepel bun run db:migrate
psql "postgres://propietario:password@localhost:5432/keepel" -c "ALTER ROLE keepel_app PASSWORD 'tu_password'"
```

Véase [Configuración de Base de Datos](#️-configuración-de-base-de-datos).

#### 5. Ejecutar la Aplicación

```bash
# Desarrollo
bun dev

# Construcción para producción
bun run build
bun start
```

</details>
### 🗄️ Configuración de Base de Datos

`db/migrations/` es la fuente de verdad del esquema y `bun run db:migrate` aplica, una sola vez
y en orden, las migraciones pendientes (`MIGRATION_DATABASE_URL` = conexión del propietario). La
migración base consolida el estado final de los antiguos `scripts/001`–`010` de Supabase, que se
conservan solo como historial. Véase [ADR 0005](docs/adr/0005-self-hosted-postgres-and-better-auth.md).

- La aplicación se conecta como `keepel_app`, sin privilegios sobre las tablas. Cada petición
  privada corre en una transacción `SET LOCAL ROLE authenticated` con el usuario verificado, que
  las políticas RLS y las funciones leen mediante `auth.uid()`.
- Toda escritura pasa por las funciones con recibo (`mutate_data`, `create_maintenance_batch`, `set_vehicle_mileage`).
- `scripts/supabase-export.sql` y `scripts/import-supabase-export.ts` migraron una sola vez los
  datos del proyecto de Supabase, conservando ids de usuario y hashes bcrypt.

### Verificación reproducible

Node.js >=20.9, Bun >=1.5 (CI fija 1.5.0; actualiza con `bun upgrade`) y Docker.
Instale Chromium con `bun x playwright install --with-deps chromium`.

```bash
bun install --frozen-lockfile
bun fmt:check
bun lint
bun type-check
bun run test
bun run test:db
bun run test:e2e
bun run build
# Al terminar, elimina el contenedor desechable de Postgres:
bun run test:db:stop
```

`bun run test` ejecuta `bun test --parallel`, que aísla cada fichero; `bun test` a secas los comparte.
`bun lint` y `bun fmt` son comandos propios de Bun y leen `.oxlintrc.json` y `.oxfmtrc.json`.
`test:db` arranca un Postgres 17 desechable (`keepel-test-pg`, solo en loopback), aplica las
migraciones a una plantilla y da a cada fichero de `tests/db` su propia base clonada: ejecuta el
handler real de la Data API, la transacción y el SQL con varias cuentas.
`test:e2e` levanta la aplicación real contra otra base desechable de ese contenedor con Better
Auth; solo Upstash y OpenPanel son servicios controlados. Ningún paso necesita secretos alojados.

[Acceptance CI](.github/workflows/acceptance.yml) exige todos estos pasos sin omitir errores
TypeScript ni reintentar pruebas fallidas. El estado **Complete data reliability gate** debe
configurarse como requerido en la protección de la rama (configuración del repositorio).
La [matriz #90](docs/testing/issue-90-acceptance.md) relaciona historias, pruebas y límites.
La analítica CRUD y los identificadores quedan diferidos por decisión expresa del usuario;
se mantiene ADR0002 y no se amplía la recogida de datos.

### ▶️ Ejecutar la Aplicación

Una vez configurado todo, ejecuta:

```bash
bun dev
```

🎉 **¡Listo!** La aplicación estará disponible en `http://localhost:3000`

### 🌐 Despliegue

<details>
<summary><strong>Opciones de Despliegue</strong></summary>

#### Vercel (Recomendado)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/devchemical/CarCare)

#### Netlify

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/devchemical/CarCare)

#### Railway

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/new/template/your-template)

**Variables de entorno necesarias:** consulta `.env.example`. Producción necesita PostgreSQL 17 (`DATABASE_URL`), `BETTER_AUTH_SECRET`, SMTP, Upstash, `APP_BASE_URL`, dos secretos HMAC independientes y, si se habilita analítica consentida, el cliente de escritura de OpenPanel.

</details>

## 📁 Estructura del Proyecto

```
Keepel/
├── 📁 app/                          # Next.js App Router
│   ├── 🔐 auth/                     # Páginas de autenticación
│   │   ├── login/                   # Inicio de sesión
│   │   ├── signup/                  # Registro de usuario
│   │   ├── signup-success/          # Confirmación de registro
│   │   ├── forgot-password/         # Pedir un enlace para cambiar la contraseña
│   │   ├── reset-password/          # Elegir otra contraseña con el enlace
│   │   ├── callback/                # OAuth callback
│   │   └── error/                   # Página de errores
│   ├── actions/privacy.ts           # Preferencias firmadas de privacidad
│   ├── 🚗 vehicles/                 # Gestión de vehículos
│   │   ├── page.tsx                 # Lista de vehículos
│   │   └── [id]/maintenance/        # Mantenimiento por vehículo
│   ├── layout.tsx                   # Layout principal
│   ├── page.tsx                     # Landing page / Dashboard
│   ├── not-found.tsx                # Página 404
│   ├── error.tsx                    # Error al cargar una página
│   ├── global-error.tsx             # Error del layout principal
│   └── globals.css                  # Orden de las capas CSS
├── 📁 components/                   # Componentes React
│   ├── privacy/                     # Consentimiento y preferencias de privacidad
│   ├── auth/                        # Componentes de autenticación
│   ├── dashboard/                   # Componentes del dashboard
│   │   ├── dashboard.tsx            # Página de inicio con sesión
│   │   ├── vehicle-timelines.tsx    # Línea de tiempo de cada vehículo
│   │   └── monthly-spending.tsx     # Gasto por meses
│   ├── home/                        # Portada pública y sus datos de ejemplo
│   ├── layout/                      # Estructura: barra, vistas, marco público
│   ├── maintenance/                 # Componentes de mantenimiento
│   │   ├── add-maintenance.tsx           # Diálogo único para añadir mantenimiento
│   │   ├── edit-maintenance-dialog.tsx   # Editar mantenimiento
│   │   ├── delete-maintenance-dialog.tsx # Eliminar mantenimiento
│   │   ├── forecast-list.tsx             # Previsiones pendientes
│   │   ├── maintenance-log.tsx           # Filas de mantenimientos por años
│   │   └── vehicle-history-screen.tsx    # Página de un vehículo
│   ├── ui/                          # Componentes del sistema de diseño
│   └── vehicles/                    # Componentes de vehículos
│       ├── add-vehicle-dialog.tsx   # Diálogo añadir vehículo
│       ├── edit-vehicle-dialog.tsx  # Diálogo editar vehículo
│       ├── delete-vehicle-dialog.tsx# Diálogo eliminar vehículo
│       ├── mileage-dialog.tsx       # Diálogo actualizar kilómetros
│       └── vehicles-screen.tsx      # Página de vehículos
├── 📁 contexts/                     # React Contexts
│   ├── AppProviders.tsx             # Root provider tree
│   ├── AuthProjectionContext.tsx    # Proyección de auth desde el servidor
│   ├── DataContext.tsx              # App data + optimistic updates
│   └── DataApiContext.tsx           # Cliente de la Data API del navegador
├── 📁 hooks/                        # Custom React hooks
├── 📁 lib/                          # Utilidades y configuración
│   ├── auth/                        # Comandos, proyección e invalidación de auth
│   ├── data/server/                 # Handler y SQL de la Data API (/api/data)
│   ├── db/                          # Pools de Postgres y withUserTransaction
│   ├── formatters.ts                # Formateadores de datos
│   └── ratelimit.ts                 # Configuración de rate limiting
├── 📁 db/migrations/                # Esquema (bun run db:migrate)
├── 📁 scripts/                      # Migrador, importación desde Supabase y SQL histórico
│   ├── 001_create_tables.sql        # Creación de tablas
│   ├── 002_create_profile_trigger.sql # Triggers de perfiles
│   ├── 003_maintenance_function.sql # Compatibilidad histórica
│   └── 004–010                      # Previsiones, migración, transacciones y totales
├── 📁 styles/                       # Tokens de diseño y capas CSS
├── 📁 public/                       # Archivos estáticos
│   ├── keepel_logo.svg              # Logo del proyecto
│   └── robots.txt                   # Reglas para crawlers
├── 📄 proxy.ts                      # Proxy de autenticación de Next.js
├── 📄 next.config.mjs               # Configuración de Next.js
├── 📄 tsconfig.json                 # Configuración de TypeScript
└── 📄 package.json                  # Dependencias del proyecto
```

### 🏗️ Arquitectura de Componentes

```mermaid
graph TD
    A[App Layout] --> B[Auth Pages]
    A --> C[Dashboard / Landing]
    A --> D[Vehicles]
    A --> E[Maintenance]

    C --> F[Dashboard Stats]
    C --> G[Recent Activity]
    C --> H[Upcoming Maintenance]
    C --> I[Vehicle Overview]

    D --> J[Vehicles List]
    D --> K[Add Vehicle Dialog]
    D --> L[Edit Vehicle Dialog]
    D --> M[Delete Vehicle Dialog]

    E --> N[Maintenance List]
    E --> O[Add Maintenance Dialog]
    E --> P[Edit Maintenance Dialog]
    E --> Q[Delete Maintenance Dialog]

    J --> R[UI Components]
    K --> R
    L --> R
    M --> R
    N --> R
    O --> R
    P --> R
    Q --> R
```

## 🎯 Funcionalidades Principales

### 🔐 Sistema de Autenticación

<table>
<tr>
<td width="50%">

**Características de Seguridad:**

- ✅ Registro con email y contraseña
- ✅ Recuperación de la contraseña por email
- ✅ Inicio de sesión seguro
- ✅ OAuth con Google
- ✅ Protección de rutas con proxy y claims verificados
- ✅ Gestión automática de sesiones
- ✅ Tokens JWT seguros

</td>
<td width="50%">

**Flow de Autenticación:**

```mermaid
graph TD
    A[Usuario] --> B[Registro/Login]
    B --> C[Better Auth en el servidor]
    C --> D[Verificación de email]
    D --> E[Cookie de sesión HttpOnly]
    E --> F[Dashboard]
    F --> G[Rutas Protegidas]
```

</td>
</tr>
</table>

### 🚗 Gestión Completa de Vehículos

| Función                | Descripción                           | Estado |
| ---------------------- | ------------------------------------- | ------ |
| **Añadir vehículo**    | Registro completo con todos los datos | ✅     |
| **Editar Información** | Actualización de datos existentes     | ✅     |
| **Eliminar Vehículo**  | Borrado seguro con confirmación       | ✅     |
| **Vista de Lista**     | Listado con información resumida      | ✅     |
| **Búsqueda/Filtros**   | Encontrar vehículos rápidamente       | 🚧     |
| **Importar/Exportar**  | Gestión masiva de datos               | 🔄     |

**Información que se gestiona:**

- 📋 Datos básicos (marca, modelo, año, color)
- 🔢 Números de identificación (VIN, placa)
- 📏 Control de kilometraje actual
- 📅 Fechas de compra y registro
- 💰 Valor del vehículo
- 📎 Documentos y fotos

### 🔧 Sistema de Mantenimiento Avanzado

<details>
<summary><strong>Ver funcionalidades de mantenimiento</strong></summary>

#### Tipos de Mantenimiento Soportados

- 🛢️ **Cambio de aceite y filtros**
- 🔧 **Mantenimiento preventivo**
- ⚙️ **Reparaciones mecánicas**
- 🚗 **Servicios de carrocería**
- 🔋 **Sistema eléctrico**
- 🛞 **Neumáticos y alineación**
- ❄️ **Aire acondicionado**
- 🔍 **Inspecciones técnicas**

#### Características Principales

- 📅 **Programación inteligente** de próximos servicios
- 💰 **Control detallado** de costos por servicio
- 📊 **Reportes** de gastos por período
- 🔔 **Notificaciones** de mantenimientos próximos
- 📋 **Notas** y observaciones detalladas
- 📎 **Archivos adjuntos** (facturas, fotos)
- 📈 **Análisis** de patrones de mantenimiento

</details>

### 📊 Dashboard Inteligente

El dashboard centraliza toda la información importante:

<table>
<tr>
<td width="25%">

**📈 Estadísticas**

- Total de vehículos
- Mantenimientos del mes
- Gastos acumulados
- Próximos servicios

</td>
<td width="25%">

**🕒 Actividad Reciente**

- Últimos mantenimientos
- Nuevos vehículos
- Actualizaciones
- Recordatorios

</td>
<td width="25%">

**⏰ Próximos Servicios**

- Mantenimientos pendientes
- Fechas importantes
- Alertas por kilometraje
- Recordatorios automáticos

</td>
<td width="25%">

**🚗 Vista General**

- Estado de vehículos
- Resumen de costos
- Gráficos de rendimiento
- Acciones rápidas

</td>
</tr>
</table>

## 🔒 Seguridad y Privacidad

<div align="center">

|       🛡️ Característica       |                  📋 Descripción                   |  ✅ Estado   |
| :---------------------------: | :-----------------------------------------------: | :----------: |
| **Row Level Security (RLS)**  |       Cada persona solo accede a sus datos        | Implementado |
|   **Autenticación propia**    |  Sesiones necesarias con validación del servidor  | Implementado |
| **Validación de Formularios** |       Validación cliente y servidor con Zod       | Implementado |
|    **Proxy de Protección**    |   Rutas protegidas mediante claims verificados    | Implementado |
|     **Transporte HTTPS**      |       HSTS y conexiones HTTPS en producción       | Implementado |
|    **Analítica opcional**     | Eventos anónimos del servidor tras consentimiento | Implementado |

</div>

### 🔐 Arquitectura de Seguridad

```mermaid
graph TD
    A[Usuario] --> B[Next.js Proxy]
    B --> C{Claims verificados?}
    C -->|Sí| D[Server Auth Boundary]
    C -->|No| E[Redirect Login]
    D --> F[Row Level Security]
    F --> G[PostgreSQL Database]
    G --> H[Solo datos del usuario]
```

### 🛡️ Implementación de RLS

Las políticas de seguridad garantizan que:

- ✅ Los usuarios solo ven **sus propios vehículos**
- ✅ Los mantenimientos están **asociados al propietario**
- ✅ No hay **acceso cruzado** entre personas usuarias
- ✅ La analítica no recibe perfiles, correos ni identificadores de vehículos o mantenimientos

La política pública está disponible en [`/privacidad`](https://keepel.chemicaldev.com/privacidad). Los procedimientos internos se documentan en `docs/privacy/data-rights-runbook.md`.

---

## 🎨 Diseño y Experiencia de Usuario

### 🌈 Sistema de Diseño

<table>
<tr>
<td width="33%">

**🎨 Paleta de Colores**

- 🟢 **Primario**: Verde profesional
- ⚫ **Neutro**: Grises modernos
- 🔴 **Alertas**: Rojos para advertencias
- 🔵 **Información**: Azules para datos

</td>
<td width="33%">

**📱 Responsive Design**

- 📱 **Mobile First**: Optimizado para móviles
- 📱 **Tablet Ready**: Funcional en tablets
- 💻 **Desktop**: Experiencia completa
- 🖥️ **Large Screens**: Aprovecha espacio extra

</td>
<td width="33%">

**♿ Accesibilidad**

- 🔤 **ARIA Labels**: Etiquetas descriptivas
- ⌨️ **Navegación**: Uso completo con teclado
- 🎯 **Contraste**: Cumple estándares WCAG
- 🔊 **Screen Readers**: Compatible

</td>
</tr>
</table>

### 🎭 Temas y Personalización

- 🌞 **Modo Claro**: Interfaz brillante y limpia
- 🌙 **Modo Oscuro**: Reducción de fatiga visual
- 🎨 **Personalización**: Colores adaptables
- 💾 **Persistencia**: Preferencias guardadas

---

## 📱 Guía de Uso

### 🚀 Primeros Pasos

<details>
<summary><strong>1. 📝 Registro e Inicio de Sesión</strong></summary>

1. **Crear cuenta nueva:**
   - Ve a `/auth/signup`
   - Completa email, nombre y contraseña
   - Verifica tu email
   - Serás redirigido al dashboard

2. **Iniciar sesión:**
   - Ve a `/auth/login`
   - Ingresa email y contraseña
   - Accede directamente al dashboard

</details>

<details>
<summary><strong>2. 🚗 Gestionar Vehículos</strong></summary>

1. **Añadir el primer vehículo:**
   - Desde el inicio, pulsa «Añadir vehículo»
   - Completa información básica (marca, modelo, año)
   - Agrega datos opcionales (placa, VIN, color)
   - Guarda y verifica en la lista

2. **Editar vehículo:**
   - Ve a la lista de vehículos
   - Abre el menú de acciones del vehículo y elige «Editar»
   - Modifica la información necesaria
   - Confirma los cambios

</details>

<details>
<summary><strong>3. 🔧 Registrar Mantenimientos</strong></summary>

1. **Primer mantenimiento:**
   - Pulsa «Añadir mantenimiento» (en el móvil, el botón «+»)
   - Elige el vehículo
   - Indica si ya está hecho o está por hacer
   - Elige el trabajo y rellena la fecha, los kilómetros y el coste

2. **Ver historial:**
   - Desde la página del vehículo
   - Revisa todos los servicios anteriores
   - Recorre todas las páginas del historial
   - Consulta el total completo de registros y gastos

</details>

<details>
<summary><strong>4. 📊 Usar el Dashboard</strong></summary>

- **Vista general:** Estadísticas principales en la parte superior
- **Próximos servicios:** Lista de mantenimientos pendientes
- **Actividad reciente:** Últimas acciones realizadas
- **Acciones rápidas:** Botones para funciones comunes

</details>

## 🤝 Contribuir al Proyecto

¡Nos encanta recibir contribuciones! Hay muchas formas de ayudar a mejorar Keepel.

### 🎯 Formas de Contribuir

<table>
<tr>
<td width="25%">

**🐛 Reportar Bugs**

- Abre un [issue](https://github.com/devchemical/CarCare/issues)
- Describe el problema detalladamente
- Incluye pasos para reproducir
- Agrega capturas si es necesario

</td>
<td width="25%">

**✨ Nuevas Características**

- Propón ideas en [Discussions](https://github.com/devchemical/CarCare/discussions)
- Abre un issue con tu propuesta
- Espera feedback antes de desarrollar
- Sigue las pautas del proyecto

</td>
<td width="25%">

**📖 Documentación**

- Mejora el README
- Agrega comentarios al código
- Crea guías de usuario
- Traduce contenido

</td>
<td width="25%">

**🧪 Testing**

- Escribe pruebas unitarias
- Reporta problemas de usabilidad
- Prueba en diferentes dispositivos
- Valida accesibilidad

</td>
</tr>
</table>

### 🔄 Proceso de Contribución

```mermaid
graph LR
    A[1. Fork] --> B[2. Clone]
    B --> C[3. Branch]
    C --> D[4. Develop]
    D --> E[5. Test]
    E --> F[6. Commit]
    F --> G[7. Push]
    G --> H[8. PR]
    H --> I[9. Review]
    I --> J[10. Merge]
```

#### Pasos Detallados

1. **🍴 Fork el Repositorio**

   ```bash
   # Crea tu fork desde GitHub UI
   ```

2. **📥 Clona tu Fork**

   ```bash
   git clone https://github.com/tu-usuario/Keepel.git
   cd Keepel
   ```

3. **🌿 Crea una Rama**

   ```bash
   git checkout -b feature/nombre-descriptivo
   # o
   git checkout -b fix/descripcion-del-bug
   ```

4. **💻 Desarrolla tu Característica**

   ```bash
   # Instala dependencias
   bun install --frozen-lockfile

   # Ejecuta en modo desarrollo
   bun dev

   # Haz tus cambios...
   ```

5. **✅ Prueba tus Cambios**

   ```bash
   # Ejecuta linting
   bun lint

   # Construye el proyecto
   bun run build

   # Prueba manualmente
   ```

6. **📝 Commit con Conventional Commits**

   ```bash
   git add .
   git commit -m "feat: agrega función de exportar datos"
   # o
   git commit -m "fix: corrige error en validación de formularios"
   ```

7. **📤 Push y Pull Request**

   ```bash
   git push origin feature/nombre-descriptivo
   ```

   Luego crea un Pull Request desde GitHub UI.

### 📋 Pautas de Contribución

<details>
<summary><strong>🎨 Estándares de Código</strong></summary>

#### TypeScript

- ✅ Usa tipos estrictos
- ✅ Evita `any`
- ✅ Documenta funciones complejas
- ✅ Usa interfaces para objetos

#### React/Next.js

- ✅ Componentes funcionales con hooks
- ✅ Usa Server Components cuando sea posible
- ✅ Props tipadas con TypeScript
- ✅ Manejo de errores apropiado

#### Styling

- ✅ CSS Modules con los tokens de `styles/tokens.css`
- ✅ Usa los componentes de `components/ui`
- ✅ Mantén consistencia visual
- ✅ Responsive design obligatorio

#### Base de Datos

- ✅ Usa Row Level Security
- ✅ Valida datos en servidor
- ✅ Manejo de errores de DB
- ✅ Migraciones documentadas

</details>

<details>
<summary><strong>📝 Conventional Commits</strong></summary>

Usamos [Conventional Commits](https://www.conventionalcommits.org/) para mantener un historial limpio:

- `feat:` Nueva característica
- `fix:` Corrección de bugs
- `docs:` Cambios en documentación
- `style:` Cambios de formato (no afectan lógica)
- `refactor:` Refactorización de código
- `test:` Agregar o modificar pruebas
- `chore:` Mantenimiento y tareas auxiliares

**Ejemplos:**

```bash
feat(vehicles): agrega filtro por marca
fix(auth): corrige redirección después del login
docs(readme): actualiza guía de instalación
```

</details>

### 🏆 Reconocimientos

Todos los contribuidores aparecerán en nuestra sección de reconocimientos:

<!-- ALL-CONTRIBUTORS-BADGE:START - Do not remove or modify this section -->

[![All Contributors](https://img.shields.io/badge/all_contributors-1-orange.svg)](#contributors)

<!-- ALL-CONTRIBUTORS-BADGE:END -->

## Contributors ✨

Gracias a todas estas personas maravillosas ([emoji key](https://allcontributors.org/docs/en/emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- markdownlint-disable -->
<table>
  <tr>
    <td align="center"><a href="https://github.com/devchemical"><img src="https://avatars.githubusercontent.com/u/devchemical?v=4" width="100px;" alt=""/><br /><sub><b>DevChemical</b></sub></a><br /><a href="https://github.com/devchemical/CarCare/commits?author=devchemical" title="Code">💻</a> <a href="#design-devchemical" title="Design">🎨</a> <a href="https://github.com/devchemical/CarCare/commits?author=devchemical" title="Documentation">📖</a></td>
  </tr>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

Este proyecto sigue la especificación de [all-contributors](https://github.com/all-contributors/all-contributors). ¡Las contribuciones de cualquier tipo son bienvenidas!

## �️ Roadmap

### 🎯 Versión Actual (v1.0)

- ✅ Autenticación segura en el servidor (Better Auth)
- ✅ Gestión completa de vehículos
- ✅ Sistema de mantenimiento
- ✅ Dashboard con estadísticas
- ✅ Diseño responsive
- ✅ Row Level Security

### 🚀 Próximas Características (v1.1)

- 🧪 `bun test`, Playwright y API real implementados; ver la matriz de aceptación
- 🔄 **API REST completa** para integraciones
- 📊 **Reportes avanzados** con gráficos mejorados
- 🌍 **Internacionalización** (i18n) Español/Inglés
- 🔍 **Búsqueda avanzada** con filtros múltiples

### 🎨 Mejoras Futuras (v1.2)

- 📱 **Aplicación móvil nativa** (React Native)
- 📸 **OCR para facturas** automático
- 🔗 **Integración con talleres** mecánicos
- 💳 **Gestión de presupuestos** y finanzas
- 🚗 **Comparador de costos** entre vehículos

### 🚀 Visión a Largo Plazo (v2.0)

- 🤖 **IA para predicción** de mantenimientos
- 📈 **Analytics avanzados** de rendimiento
- 🔧 **Integraciones con APIs** de fabricantes
- 🛒 **Marketplace de servicios**
- 💡 **Motor de recomendaciones**

<details>
<summary><strong>Ver roadmap detallado</strong></summary>

| Característica       | Prioridad |      Estado      | Versión Estimada |
| -------------------- | :-------: | :--------------: | :--------------: |
| Testing Setup        |  🔥 Alta  | ✅ Implementado  |       v1.0       |
| API REST             |  🔥 Alta  |  🔄 En progreso  |       v1.1       |
| Reportes Avanzados   | 🟡 Media  |  📋 Planificado  |       v1.1       |
| Multi-idioma         | 🟡 Media  |  📋 Planificado  |       v1.1       |
| App Móvil            |  🔥 Alta  |  📋 Planificado  |       v1.2       |
| OCR para Facturas    | 🟡 Media  | 💡 Investigación |       v1.2       |
| IA Predictiva        |  🔵 Baja  | 💡 Investigación |       v2.0       |
| Integración Talleres |  🔵 Baja  | 💡 Investigación |       v2.0       |

</details>

¿Quieres influir en el roadmap? [Únete a las discusiones](https://github.com/devchemical/CarCare/discussions) o [propón nuevas características](https://github.com/devchemical/CarCare/issues/new?assignees=&labels=enhancement&template=feature_request.md).

---

## �📄 Licencia

Este proyecto está bajo la **Licencia MIT**. Esto significa que puedes:

- ✅ **Usar** el código para cualquier propósito
- ✅ **Modificar** el código según tus necesidades
- ✅ **Distribuir** copias del software
- ✅ **Incluir** en proyectos comerciales
- ✅ **Hacer fork** y crear versiones derivadas

**Únicos requisitos:**

- 📄 Incluir el archivo de licencia original
- 👤 Dar crédito al autor original

Ver el archivo [`LICENSE`](LICENSE) para más detalles.

---

## 🆘 Soporte y Ayuda

### 🤔 ¿Necesitas Ayuda?

<table>
<tr>
<td width="25%">

**📖 Documentación**

- [README completo](README.md)
- [Guía de instalación](#instalación)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Pautas de contribución](#contribuir-al-proyecto)

</td>
<td width="25%">

**🐛 Reportar Problemas**

- [Issues de GitHub](https://github.com/devchemical/CarCare/issues)
- [Template de bug report](https://github.com/devchemical/CarCare/issues/new?template=bug_report.md)
- [Buscar problemas existentes](https://github.com/devchemical/CarCare/issues?q=is%3Aissue)

</td>
<td width="25%">

**💬 Discusiones**

- [GitHub Discussions](https://github.com/devchemical/CarCare/discussions)
- [Preguntas y respuestas](https://github.com/devchemical/CarCare/discussions/categories/q-a)
- [Ideas y sugerencias](https://github.com/devchemical/CarCare/discussions/categories/ideas)

</td>
<td width="25%">

**📚 Recursos Externos**

- [Documentación de Better Auth](https://www.better-auth.com/docs)
- [Documentación de PostgreSQL](https://www.postgresql.org/docs/17/)
- [Documentación de Next.js](https://nextjs.org/docs)

</td>
</tr>
</table>

### 📧 Contacto Directo

- **📧 Email**: [soporte@keepel.dev](mailto:soporte@keepel.dev)
- **🐦 Twitter**: [@KeepelDev](https://twitter.com/KeepelDev)
- **💼 LinkedIn**: [Keepel](https://linkedin.com/company/keepel)

### ⚡ Tiempo de Respuesta

- 🐛 **Bugs críticos**: 24-48 horas
- 🔧 **Problemas técnicos**: 2-5 días laborales
- 💡 **Nuevas características**: 1-2 semanas
- 📖 **Documentación**: 1-3 días laborales

---

<div align="center">

## 🌟 ¡Apoya el Proyecto!

<p>Si Keepel te ha sido útil, considera:</p>

[![GitHub Stars](https://img.shields.io/github/stars/devchemical/Keepel?style=social)](https://github.com/devchemical/CarCare/stargazers)
[![GitHub Forks](https://img.shields.io/github/forks/devchemical/Keepel?style=social)](https://github.com/devchemical/CarCare/network/members)
[![GitHub Watchers](https://img.shields.io/github/watchers/devchemical/Keepel?style=social)](https://github.com/devchemical/CarCare/watchers)

<p>⭐ <strong>Dar una estrella al repositorio</strong></p>
<p>🔄 <strong>Compartir con otros desarrolladores</strong></p>
<p>🤝 <strong>Contribuir con código o documentación</strong></p>
<p>💡 <strong>Proponer nuevas características</strong></p>

---

<div align="center">

**Keepel** - _Mantén tus vehículos en perfecto estado_ 🚗✨

Desarrollado con ❤️ por [DevChemical](https://github.com/devchemical)

---

<sub>© 2026 Keepel. Todos los derechos reservados bajo la Licencia MIT.</sub>

</div>
