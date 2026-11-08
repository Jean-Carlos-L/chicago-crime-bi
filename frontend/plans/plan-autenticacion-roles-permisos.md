# Plan de ejecución — Autenticación, roles y permisos (frontend)

> **Estado:** planificación. Este documento no implementa cambios.
> **Alcance:** exclusivamente el repositorio `frontend/`.
> **Fecha:** 2026-11-07.
> **Restricciones respetadas:** no hay backend nuevo, no se modifican archivos de configuración, no se instalan dependencias y no se modifica código fuente en esta fase.

---

## A. Diagnóstico del estado actual

### A.1. Stack y herramientas verificadas

| Elemento | Versión / situación verificada | Fuente |
|---|---|---|
| React | `^19.3.1` | `package.json` |
| React DOM | `^19.3.1` | `package.json` |
| TypeScript | `~6.0.3` | `package.json` |
| Vite | `^8.3.4` | `package.json` |
| Tailwind CSS | `4.3.3` + `@tailwindcss/vite` | `package.json`, `vite.config.ts` |
| Estado de datos remotos | `@tanstack/react-query` `5.104.5` | `package.json` |
| Gráficos | `plotly.js-dist-min` + `react-plotly.js` | `package.json` |
| Router | **No hay router**. Navegación por hash manual | `src/App.tsx` |
| Estado global | **No hay store global**. Solo un Context para filtros | `src/context/` |
| Pruebas | **No hay framework de pruebas ni archivos de test** | búsqueda en el repositorio |
| Lint / verificación | `npm run lint` (ESLint 10) y `npm run build` (`tsc -b && vite build`) | `package.json` |

El proyecto usa React Compiler (`vite.config.ts`) y TypeScript estricto con `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` y `erasableSyntaxOnly` (`tsconfig.app.json`). Cualquier archivo nuevo debe respetar esas restricciones y el estilo existente: indentación de 3 espacios, comillas dobles en la mayoría de `src`, componentes funcionales y exports por defecto para páginas/componentes.

### A.2. Estructura de directorios actual

```text
frontend/
├── public/
│   ├── favicon.svg
│   ├── icons.svg
│   └── geo/community_areas.geojson
├── src/
│   ├── api/
│   │   ├── client.ts
│   │   └── hooks.ts
│   ├── components/
│   │   ├── Card.tsx
│   │   ├── ChartCard.tsx
│   │   ├── ChartState.tsx
│   │   ├── FilterBar.tsx
│   │   ├── HotspotsTable.tsx
│   │   ├── KpiCard.tsx
│   │   ├── KpiRow.tsx
│   │   ├── MultiSelect.tsx
│   │   ├── Plot.tsx
│   │   ├── RatesTable.tsx
│   │   ├── TrendsTable.tsx
│   │   └── charts/ (8 gráficos)
│   ├── context/
│   │   ├── FiltersContext.tsx
│   │   ├── filtersContextValue.ts
│   │   └── useFilters.ts
│   ├── pages/
│   │   ├── About.tsx
│   │   ├── CrimeTypes.tsx
│   │   ├── Geographic.tsx
│   │   ├── Overview.tsx
│   │   ├── Predictions.tsx
│   │   └── Temporal.tsx
│   ├── theme/plotlyTheme.ts
│   ├── types/api.ts
│   ├── utils/format.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig*.json
└── vite.config.ts
```

### A.3. Navegación y rutas

No existe `react-router` ni ningún router. La navegación está implementada manualmente en `src/App.tsx`:

- `TABS` define seis pestañas estáticas: `resumen`, `tipos`, `temporal`, `geografico`, `predicciones`, `metodologia` (`src/App.tsx:13-20`).
- `readHash()` lee `window.location.hash` y devuelve la pestaña válida o `resumen` (`src/App.tsx:26-29`).
- `Page` renderiza la página según el id (`src/App.tsx:31-47`).
- El estado activo es local (`useState<TabId>`) y se sincroniza con `hashchange`/`popstate` (`src/App.tsx:49-66`).
- La navegación usa `history.pushState` y `history.replaceState` (`src/App.tsx:57`, `src/App.tsx:68-73`).
- La barra de pestañas tiene accesibilidad de tablist y navegación por teclado (`src/App.tsx:75-93`, `src/App.tsx:143-175`).

**Consecuencia para el plan:** la protección de rutas debe integrarse en este mecanismo de hash. No es imprescindible instalar un router; se puede añadir una capa de autorización que filtre `TABS` y valide el hash antes de renderizar. Instalar `react-router` sería una decisión aparte que afecta la arquitectura y no está justificada por el código actual.

### A.4. Estado global y local

- Estado de filtros: `FiltersContext` con patrón dividido en tres archivos:
  - `FiltersContext.tsx`: provider y estado.
  - `filtersContextValue.ts`: definición del contexto.
  - `useFilters.ts`: hook con validación de provider.
- Estado local: `useState` en páginas y gráficos (`Temporal`, `Predictions`, `ChoroplethMap`, `MultiSelect`).
- Estado remoto: TanStack Query en `src/api/hooks.ts`. `QueryClient` se configura en `src/main.tsx:8` y se provee en `src/main.tsx:12`.
- No hay contexto de usuario, sesión, permisos ni administración.

**Patrón reutilizable:** replicar la separación `authContextValue.ts` + `AuthContext.tsx` + `useAuth.ts` para mantener consistencia con el contexto existente.

### A.5. Consulta y almacenamiento de datos

- `src/api/client.ts:1` toma `VITE_API_URL`; `get()` construye query string y hace `fetch` sin cabeceras de autenticación (`src/api/client.ts:5-18`).
- `src/api/hooks.ts` concentra los hooks de analítica y predicción. `useApi` mezcla los filtros globales con parámetros extra (`src/api/hooks.ts:8-17`).
- Endpoints actuales: `/analytics/summary`, `/analytics/timeseries`, `/analytics/filters`, `/analytics/crime-types`, `/analytics/heatmap`, `/analytics/map/zones`, `/analytics/map/points`, `/predict/trends`, `/predict/series/:type`, `/predict/metrics`.
- Las predicciones usan `VITE_PREDICT_API_URL` (`src/api/hooks.ts:6`).
- El GeoJSON se sirve desde `public/geo/community_areas.geojson` y se carga con `fetch("/geo/community_areas.geojson")` (`src/api/hooks.ts:45-59`).
- `.env` local define `VITE_API_URL=http://localhost:8000` y `VITE_PREDICT_API_URL=http://localhost:8001`; `.env.production` los deja vacíos.
- No existe `localStorage`, `sessionStorage`, IndexedDB ni archivo de usuarios.

**Consecuencia:** los datos analíticos ya vienen de servicios externos al frontend; la autenticación simulada será una capa independiente que no debe alterar `api/client.ts` ni los endpoints. El control de acceso será de interfaz, no de datos.

### A.6. Páginas y funcionalidades existentes

| Pestaña / página | Contenido verificado | Relación con la matriz |
|---|---|---|
| `resumen` → `Overview.tsx` | KPIs (`total`, `top_type`, `variation`, `daily_avg`), serie mensual, top 10 tipos, violentos vs. no violentos | Visible para los tres roles |
| `tipos` → `CrimeTypes.tsx` | KPIs `property`, `violent`, `arrest`, `weapon`; top 10 tipos; **ArrestChart**; WeaponsChart; GroupsChart | Los datos de arrestos deben evaluarse como funcionalidad avanzada (ver pregunta I.8) |
| `temporal` → `Temporal.tsx` | Serie mensual/anual y heatmap día-hora | Visible para los tres roles |
| `geografico` → `Geographic.tsx` | KPIs `top_zone`, `rate`; mapa coroplético; hotspots; **RatesTable** | `rate` y `RatesTable` son “tasas por 100.000 hab.” y deben restringirse a Analista/Administrador |
| `predicciones` → `Predictions.tsx` | Selector de tipo, ForecastChart, TrendsTable, métricas de validación del modelo | Debe restringirse a Analista/Administrador |
| `metodologia` → `About.tsx` | Fuente, definiciones, limitaciones, uso ético, indicadores | Visible para los tres roles |
| — | No existe exportación de resultados | Funcionalidad nueva para Analista/Administrador |
| — | No existe gestión de usuarios | Funcionalidad nueva para Administrador |
| — | No existe estado del sistema ni configuración administrativa | Funcionalidades nuevas para Administrador |
| — | No existe login/logout ni sesión | Funcionalidad nueva |

### A.7. Filtros actuales y posible clasificación

`FilterBar.tsx` (`src/components/FilterBar.tsx:28-92`) ofrece:

- Fecha “Desde” y “Hasta”.
- Multiselección de tipo de delito.
- Multiselección de community area.
- Botón “Restablecer filtros”.
- Chips de filtros activos.

No existen filtros “avanzados” separados. Por tanto, la distinción entre filtros básicos y avanzados que menciona el enunciado **no está implementada** y requiere una decisión (pregunta I.7). Una opción conservadora es considerar los filtros actuales como básicos y no agregar filtros avanzados en esta tarea; otra es añadir controles adicionales para Analista/Administrador, pero eso amplía el alcance y depende de qué parámetros admite la API.

### A.8. Estilos y componentes visuales reutilizables

- Tokens de color y tipografía en `src/index.css:3-17` (`bg`, `surface`, `surface-2`, `border`, `primary`, `primary-soft`, `text`, `muted`, `good`, `bad`, `warn`).
- Contenedores: `Card.tsx`, `ChartCard.tsx`.
- Indicadores: `KpiCard.tsx`, `KpiRow.tsx`.
- Estados de carga/error: `ChartState.tsx`.
- Gráficos: `Plot.tsx` y `src/components/charts/*`.
- Tablas: `HotspotsTable.tsx`, `RatesTable.tsx`, `TrendsTable.tsx`.
- Inputs y selects: estilos Tailwind inline; `MultiSelect.tsx` es el patrón para selección múltiple.
- No hay librería de componentes UI, modales ni formularios. Las pantallas nuevas deben construirse con Tailwind y estos patrones, sin agregar una librería visual.

### A.9. Puntos de integración identificados

1. `src/main.tsx`: punto de entrada para envolver la app con el provider de autenticación.
2. `src/App.tsx`: punto central de navegación, cabecera, pestañas, filtros y renderizado de páginas. Aquí debe integrarse el guard de rutas y el filtrado de pestañas.
3. `src/pages/CrimeTypes.tsx`: ocultar/bloquear KPIs y gráfico de arrestos para Ciudadano.
4. `src/pages/Geographic.tsx` y `src/components/charts/ChoroplethMap.tsx`: ocultar/bloquear tasas por 100.000 para Ciudadano.
5. `src/pages/Predictions.tsx`: restringir la pestaña completa.
6. Cabecera de `App.tsx`: añadir identidad del usuario, rol, logout y acceso a administración.
7. Nuevas páginas: Login, Usuarios, Estado del sistema, Configuración.
8. Nuevos servicios/utilidades: repositorio de usuarios, token de sesión, permisos, CSV.

### A.10. Hallazgos que condicionan el diseño

- No se puede escribir en `public/users.json` desde el navegador; solo se puede leer.
- No hay backend de autenticación ni endpoint de usuarios.
- La autorización será **solo de interfaz** y no puede impedir que un usuario manipule `sessionStorage`, `localStorage`, el código o las llamadas a los endpoints públicos.
- No hay pruebas automatizadas; introducirlas requiere agregar dependencias de desarrollo, lo que debe decidirse.
- La navegación por hash permite URLs directas como `#predicciones`; el guard debe validar también la carga inicial y `hashchange`, no solo los clics.

---

## B. Objetivo y alcance

### B.1. Objetivo

Incorporar al dashboard un flujo simulado de autenticación, sesión, usuarios, roles y permisos que:

- Permita iniciar y cerrar sesión.
- Valide credenciales contra una fuente de datos simulada.
- Genere y almacene un token de sesión en `sessionStorage`.
- Restaure y valide la sesión al recargar o navegar.
- Proteja la navegación y las funcionalidades según una matriz centralizada de permisos.
- Permita a Administrador gestionar usuarios y roles.
- Adapte la interfaz existente al rol del usuario.
- Incorpore exportación de resultados para Analista/Administrador.
- Incorpore secciones administrativas simuladas de estado y configuración.

### B.2. Dentro del alcance

- Login simulado con correo/contraseña (o el mecanismo que se decida).
- Repositorio de usuarios con datos semilla en `public/` y persistencia local para altas/ediciones.
- Contexto de autenticación y hook de permisos.
- Guard de rutas por hash y guard de componentes/funcionalidades.
- Adaptación visual de pestañas, cabecera y páginas existentes.
- CRUD de usuarios por parte de Administrador.
- Exportación CSV de resultados de consulta.
- Pantallas simuladas de estado y configuración del sistema.
- Estrategia de pruebas (manual y/o automatizada según decisión).

### B.3. Fuera del alcance

- Backend, API, servidor, base de datos o servicio externo.
- Autenticación real, tokens firmados por servidor, refresh tokens reales, OAuth, SSO.
- Seguridad real: cualquier usuario puede inspeccionar y alterar el almacenamiento del navegador.
- Recuperación de contraseña por correo, verificación de correo, MFA.
- Auditoría persistente, logs del servidor, control de acceso a los endpoints de datos.
- Escritura en `public/users.json` o en el sistema de archivos.
- Cambios en `package.json`, dependencias o configuración durante la fase de planificación.
- Rediseño general del dashboard.

### B.4. Limitaciones que deben quedar explícitas en la implementación

- La autenticación es demostrativa y **no proporciona seguridad real**.
- Las credenciales y el token viven en el navegador; pueden leerse y modificarse.
- Ocultar un botón no impide acceder a la funcionalidad ni a los datos.
- Los endpoints analíticos actuales no tienen autenticación; el control es únicamente de interfaz.
- `sessionStorage` es por pestaña y se borra al cerrar la pestaña; no se comparte entre pestañas.
- La duración y validez del token dependen del reloj del cliente.

---

## C. Propuesta de arquitectura

La propuesta reutiliza la arquitectura existente: React + Context + hooks + TypeScript + Tailwind, sin router ni store externo. Se añaden módulos pequeños y cohesivos.

### C.1. Organización propuesta de archivos

Los nombres son una propuesta alineada con las convenciones actuales; el agente implementador puede ajustarlos si mantiene la separación de responsabilidades.

```text
public/
└── users.json                          # Semilla de usuarios de solo lectura

src/
├── types/
│   └── auth.ts                         # Role, Permission, UserRecord, PublicUser, Session
├── auth/
│   ├── roles.ts                        # Etiquetas de rol y matriz rol → permisos
│   ├── permissions.ts                  # Constantes de permisos, hasPermission, useCan
│   └── routes.ts                       # Registro de pestañas con permiso requerido
├── services/
│   ├── usersRepository.ts              # Lectura de semilla + overlay localStorage + CRUD
│   └── authService.ts                  # Login, logout, token, revalidación
├── context/
│   ├── authContextValue.ts             # Tipo del contexto
│   ├── AuthContext.tsx                 # AuthProvider
│   └── useAuth.ts                      # Hook de acceso al contexto
├── components/
│   ├── UserMenu.tsx                    # Nombre, rol, logout
│   ├── ExportButton.tsx                # Botón de exportación reutilizable
│   ├── guards/
│   │   ├── PermissionGate.tsx          # Renderizado condicional por permiso
│   │   └── AccessDenied.tsx            # Estado 403 de interfaz
│   └── admin/
│       ├── UserTable.tsx
│       └── UserForm.tsx
├── pages/
│   ├── Login.tsx
│   ├── Users.tsx                       # Administración de usuarios
│   ├── SystemStatus.tsx                # Estado del sistema
│   └── Settings.tsx                    # Configuración simulada
└── utils/
    └── csv.ts                          # Serialización y descarga CSV
```

No se propone crear una carpeta `features/` ni una arquitectura nueva. La estructura actual es suficientemente plana y debe mantenerse.

### C.2. Modelo de datos propuesto

```ts
// src/types/auth.ts
export type Role = "citizen" | "analyst" | "admin";
export type UserStatus = "active" | "inactive";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;      // o password, según decisión I.3
  role: Role;
  status: UserStatus;
  createdAt: string;         // ISO
  updatedAt: string;         // ISO
  source?: "seed" | "local"; // útil para merge y auditoría visual
}

export type PublicUser = Omit<UserRecord, "passwordHash" | "password">;

export interface Session {
  token: string;
  userId: string;
  role: Role;
  issuedAt: number;
  expiresAt: number;
}
```

El archivo semilla `public/users.json` debe tener la misma forma que `UserRecord[]` (o `{ users: UserRecord[] }`) y no debe contener datos reales. Los campos mínimos son id, name, email, credencial, role y status.

### C.3. Almacenamiento simulado de usuarios

#### Alternativas evaluadas

| Alternativa | Ventajas | Desventajas | Veredicto |
|---|---|---|---|
| **A. `public/users.json` como semilla + `localStorage` como overlay** | Simple; sin dependencias; lectura inicial por `fetch`; persistencia de altas/ediciones; fácil de inspeccionar y reiniciar; coherente con el stack actual | Cuota limitada (~5-10 MB); sin transacciones; concurrencia entre pestañas con “última escritura gana”; datos visibles y manipulables; requiere lógica de merge | **Recomendada** para el alcance demostrativo |
| **B. IndexedDB** | Mayor capacidad; estructura; operaciones asíncronas; mejor para muchos registros | Más código; API más verbosa; sobredimensionado para decenas de usuarios; pruebas más complejas | Viable, no necesaria |
| **C. Solo memoria (`useState`/context)** | Mínima complejidad | Pierde altas y ediciones al recargar; incumple la persistencia esperada | No recomendada |
| **D. File System Access API / OPFS** | Permitiría escribir archivos locales | Soporte irregular; requiere permisos del usuario; no es una base de datos; mala experiencia | No recomendada |
| **E. Service Worker + Cache API** | Podría simular escritura | Complejo; no aporta persistencia estructurada; difícil de mantener | No recomendada |

#### Estrategia recomendada (pendiente de confirmación, pregunta I.2)

1. Al iniciar el repositorio, cargar `public/users.json` con `fetch("/users.json")`.
2. Leer una clave versionada de `localStorage`, por ejemplo `chicago-crime-bi.users.v1`.
3. Hacer merge por `id`:
   - Usuarios semilla sin entrada local se usan tal cual.
   - Usuarios semilla con entrada local se sobrescriben con la versión local (permite editar rol/estado de cuentas semilla).
   - Usuarios creados localmente solo existen en `localStorage`.
4. Cada alta/edición se guarda en `localStorage` como registro completo.
5. Para “eliminar”, preferir desactivar (`status: "inactive"`) antes que borrar, para preservar trazabilidad y evitar reaparición de semillas.
6. Añadir una versión de esquema y una función de reinicio que borre el overlay y vuelva a la semilla. El reinicio debe ser una acción administrativa explícita.
7. Mantener la semilla inmutable; nunca intentar `fetch` con método de escritura.

**Nota:** si se decide que los usuarios semilla no deben poder editarse, el merge puede ignorar el overlay para ids semilla. Esa es una decisión de producto (pregunta I.6).

### C.4. Autenticación y sesión

#### Flujo de login

1. El usuario abre la app; `AuthProvider` intenta restaurar la sesión.
2. Si no hay sesión válida y la ruta requiere autenticación, se muestra `Login`.
3. `Login` valida campos y llama a `authService.login(email, password)`.
4. `authService`:
   - Normaliza el correo (trim + minúsculas).
   - Busca el usuario en `usersRepository`.
   - Compara la credencial.
   - Rechaza si el usuario no existe o la contraseña no coincide con un mensaje genérico.
   - Rechaza si `status === "inactive"` con un mensaje específico.
   - Genera un token de sesión simulado.
   - Guarda el token en `sessionStorage` bajo una clave propia, por ejemplo `chicago-crime-bi.session`.
   - Devuelve el usuario público.
5. `AuthProvider` actualiza el estado a autenticado y navega a la ruta solicitada o al inicio permitido.

#### Token simulado

Propuesta de payload:

```json
{
  "sub": "uuid-del-usuario",
  "role": "analyst",
  "iat": 1762500000000,
  "exp": 1762528800000,
  "sid": "identificador-aleatorio",
  "v": 1
}
```

- Codificar el payload en Base64URL.
- Añadir un checksum determinista (por ejemplo SHA-256 con una sal constante de la app) solo para detectar manipulación accidental. **No es seguridad real** porque la sal y el algoritmo están en el cliente.
- No usar `localStorage` para el token: el requisito pide `sessionStorage`.
- No incluir la contraseña ni el hash en el token.
- La fuente de verdad del rol y estado debe ser el repositorio de usuarios, no el claim del token. Si el rol del usuario cambió, la próxima revalidación debe reflejarlo.

#### Restauración y validación

Al arrancar y en cada evento relevante:

1. Leer el token de `sessionStorage`.
2. Si no existe → `unauthenticated`.
3. Parsear y validar estructura, `exp` y checksum.
4. Buscar el usuario por `sub` en el repositorio.
5. Rechazar si no existe o está inactivo.
6. Usar el rol actual del repositorio.
7. Actualizar el estado de autenticación.

Eventos de revalidación recomendados:

- Arranque de la app.
- Cambio de hash/pestaña (a través del guard).
- `visibilitychange` al volver a la pestaña.
- Evento `storage` para cambios en `localStorage` de usuarios (otra pestaña).
- Antes de una acción sensible (por ejemplo, abrir administración o exportar).

No se propone un temporizador agresivo; basta con validar `exp` en cada revalidación/acción.

#### Logout

- Eliminar el token de `sessionStorage`.
- Limpiar el estado de autenticación.
- Limpiar la caché de TanStack Query (`queryClient.clear()`) para no reutilizar datos de una sesión anterior.
- Resetear filtros o remontar el shell autenticado para evitar que un usuario herede los filtros del anterior.
- Navegar a `#login` o al estado no autenticado.

#### Duración del token

Requiere decisión (pregunta I.5). Opciones:

- **Sesión de trabajo corta:** 30–60 minutos, sin renovación automática.
- **Jornada:** 8 horas.
- **Vinculada a la pestaña:** sin expiración explícita, dependiendo de `sessionStorage`; se pierde al cerrar la pestaña.

Recomendación para la demo: expiración de 8 horas con revalidación al recargar; suficiente para demostrar restauración sin complicar la experiencia.

### C.5. Roles y permisos

#### Constantes de permisos propuestas

```ts
export const P = {
  dashboardView: "dashboard.view",
  filtersBasic: "filters.basic",
  indicatorsView: "indicators.view",
  temporalView: "analytics.temporal",
  geographicView: "analytics.geographic",
  methodologyView: "methodology.view",
  forecastView: "forecast.view",
  ratesView: "rates.view",
  arrestsView: "arrests.view",
  exportResults: "export.results",
  usersManage: "users.manage",
  systemStatus: "system.status",
  systemSettings: "system.settings",
} as const;
```

#### Matriz rol → permisos

| Permiso interno | Ciudadano | Analista | Administrador |
|---|:---:|:---:|:---:|
| `dashboard.view` | Sí | Sí | Sí |
| `filters.basic` | Sí | Sí | Sí |
| `indicators.view` | Sí | Sí | Sí |
| `analytics.temporal` | Sí | Sí | Sí |
| `analytics.geographic` | Sí | Sí | Sí |
| `methodology.view` | Sí | Sí | Sí |
| `forecast.view` | No | Sí | Sí |
| `rates.view` | No | Sí | Sí |
| `arrests.view` | No | Sí | Sí |
| `export.results` | No | Sí | Sí |
| `users.manage` | No | No | Sí |
| `system.status` | No | No | Sí |
| `system.settings` | No | No | Sí |

`arrests.view` y un posible `filters.advanced` se derivan de la descripción de responsabilidades del enunciado, no de filas explícitas de la matriz. Deben confirmarse (preguntas I.7 e I.8).

#### Funciones centrales

```ts
export function hasPermission(role: Role, permission: Permission): boolean;
export function useCan(permission: Permission): boolean;
export function canAccessRoute(role: Role, routeId: TabId): boolean;
```

Toda decisión de acceso debe pasar por estas funciones o por un componente `PermissionGate`. No se deben dispersar comparaciones directas del tipo `role === "admin"` por los componentes.

### C.6. Protección de rutas

Se mantiene la navegación por hash, pero se centraliza el registro de rutas:

```ts
// src/auth/routes.ts (diseño)
export const ROUTES = [
  { id: "resumen", label: "Resumen", permission: P.dashboardView },
  { id: "tipos", label: "Tipos de delito", permission: P.dashboardView },
  { id: "temporal", label: "Análisis temporal", permission: P.temporalView },
  { id: "geografico", label: "Geográfico", permission: P.geographicView },
  { id: "predicciones", label: "Predicciones", permission: P.forecastView },
  { id: "metodologia", label: "Metodología", permission: P.methodologyView },
  { id: "usuarios", label: "Usuarios", permission: P.usersManage },
  { id: "sistema", label: "Estado del sistema", permission: P.systemStatus },
  { id: "configuracion", label: "Configuración", permission: P.systemSettings },
] as const;
```

Comportamiento propuesto:

- **Sin sesión:** se renderiza `Login`. Las rutas del dashboard no se muestran.
- **Sesión válida:** se muestran solo las pestañas cuyos permisos tenga el rol.
- **Hash directo a ruta permitida:** se renderiza la página.
- **Hash directo a ruta conocida pero no permitida:** se renderiza `AccessDenied` (403 de interfaz) o se redirige a la primera pestaña permitida con un aviso. Recomendación: mostrar `AccessDenied` para que el usuario entienda la denegación, sin borrar la URL. La decisión exacta se recoge en I.13.
- **Hash desconocido:** normalizar a la primera pestaña permitida.
- **Cambio de rol/estado en otra pestaña o durante la sesión:** revalidar y, si la ruta actual deja de estar permitida, mostrar `AccessDenied` o redirigir.
- **Carga inicial:** mostrar un estado de carga mientras se restaura la sesión; no renderizar contenido protegido antes de saber el rol.

La protección de rutas no debe depender de que el botón de la pestaña esté oculto. El guard debe ejecutarse también en la carga inicial y en `hashchange`.

### C.7. Protección de componentes y funcionalidades

Se proponen dos niveles:

1. **Nivel de página:** el guard de rutas decide si la página se renderiza.
2. **Nivel de subfuncionalidad:** `PermissionGate` o `useCan` decide si se muestra un KPI, gráfico, botón de exportación, acción de administración, etc.

Ejemplos de integración:

- `CrimeTypes`: ocultar `KpiRow` con id `arrest` y `ArrestChart` si no hay `arrests.view`.
- `Geographic`: ocultar el KPI `rate`, `RatesTable` y la métrica `rate` de `ChoroplethMap` si no hay `rates.view`.
- `Predictions`: la ruta completa requiere `forecast.view`.
- Botones de exportación: requieren `export.results`.
- Pestañas `usuarios`, `sistema`, `configuracion`: requieren sus permisos.

`PermissionGate` debe aceptar un fallback (por defecto `null`) y no debe usarse como única defensa: la página/acción también debe validar el permiso antes de ejecutar la operación.

### C.8. Gestión de usuarios (Administrador)

Se propone una página `Users.tsx` con:

- Tabla de usuarios: nombre, correo, rol, estado, fecha de alta, acciones.
- Búsqueda/filtro local por nombre o correo.
- Botón “Nuevo usuario”.
- Formulario de alta/edición con:
  - Nombre.
  - Correo (único, normalizado).
  - Contraseña (solo alta y reset opcional).
  - Rol (`citizen`, `analyst`, `admin`).
  - Estado (`active`, `inactive`).
- Vista de detalle o formulario de solo lectura para “consultar información”.
- Acciones:
  - Crear.
  - Editar información permitida.
  - Cambiar rol.
  - Activar/desactivar.
  - Reiniciar contraseña simulada (opcional, según decisión).
- Persistencia a través de `usersRepository`, nunca escribiendo directamente en `public/users.json`.
- Validaciones:
  - Campos obligatorios.
  - Formato de correo.
  - Correo único (comparación normalizada).
  - Contraseña mínima (definir; propuesta: 8 caracteres).
  - No permitir desactivar/rebajar al último administrador activo.
  - Evitar que un administrador se desactive o se quite a sí mismo el rol si eso lo deja sin acceso (decisión I.12).
- Al editar el usuario autenticado, refrescar `AuthProvider` para que la interfaz refleje el nuevo rol/estado.

La tabla y el formulario deben usar `Card`, los tokens de color y los estilos de inputs existentes. No hay componente modal; se puede usar un formulario inline debajo de la tabla o un `<dialog>` nativo estilizado. Recomendación: formulario inline o panel lateral simple para no introducir una librería.

### C.9. Exportación de resultados

No existe implementación previa. Se propone:

- `src/utils/csv.ts` con:
  - Escape de comillas, saltos de línea y separador.
  - Serialización a CSV.
  - Generación de `Blob` y descarga con `URL.createObjectURL`.
  - Codificación UTF-8 con BOM para compatibilidad con Excel.
- `src/components/ExportButton.tsx` que recibe:
  - `filename`.
  - `columns` (encabezados).
  - `rows` (datos ya disponibles).
  - `disabled`/`loading` opcional.
- Los datos se obtienen de los hooks existentes en la página (`useSummary`, `useTimeseries`, `useCrimeTypes`, `useZones`, `useTrends`, etc.). Llamar al hook en la página y en el gráfico no duplica la petición porque TanStack Query comparte caché por `queryKey`.
- Los botones se ubican en `ChartCard` (`actions`) o en la barra de la página.
- Solo se renderizan si `export.results` está permitido.
- Qué se exporta exactamente depende de la decisión I.9. Propuesta inicial:
  - Resumen: serie temporal + KPIs del resumen.
  - Tipos: tipos de delito + arrestos + armas.
  - Temporal: serie temporal y heatmap.
  - Geográfico: zonas, hotspots y tasas (solo roles con `rates.view`).
  - Predicciones: tabla de tendencias y métricas del modelo.
  - Usuarios (Administrador): listado de usuarios sin credenciales.

### C.10. Estado del sistema y configuración

Son secciones nuevas, sin backend. Deben presentarse claramente como simuladas.

**Estado del sistema (`SystemStatus.tsx`)** — propuesta:

- Estado general “Operativo (simulado)”.
- Versión de la app (desde `package.json` no se importa directamente en runtime; se puede definir una constante o leer `import.meta.env`).
- Número total de usuarios y usuarios activos por rol.
- Estado de la fuente de usuarios: semilla cargada / overlay local / error.
- Estado de la sesión actual: rol, emisión, expiración.
- Disponibilidad de `localStorage` y `sessionStorage`.
- Opcional: comprobación manual de conectividad con `VITE_API_URL` y `VITE_PREDICT_API_URL` usando un botón que haga `fetch` a un endpoint existente. Debe manejar errores sin romper la página.
- Acciones de mantenimiento simuladas: recargar semilla, limpiar overlay (con confirmación).

**Configuración (`Settings.tsx`)** — propuesta:

- Nombre visible de la aplicación.
- Duración de sesión en minutos (afecta solo a sesiones nuevas).
- Mensaje o banner de entorno de demostración.
- Reinicio de datos de usuarios a la semilla.
- Persistencia en `localStorage` bajo una clave versionada.
- No debe incluir configuraciones que aparenten seguridad real.

El contenido exacto requiere decisión (preguntas I.10 e I.11).

### C.11. Integración con los providers actuales

Orden propuesto en `src/main.tsx`:

```tsx
<StrictMode>
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <FiltersProvider>
        <App />
      </FiltersProvider>
    </AuthProvider>
  </QueryClientProvider>
</StrictMode>
```

Consideraciones:

- `AuthProvider` necesita acceso a `queryClient` para limpiar caché en logout; puede obtenerse con `useQueryClient`.
- Si se quiere reiniciar filtros por usuario, `FiltersProvider` debe montarse dentro del shell autenticado o recibir una `key` basada en el id de usuario.
- `StrictMode` ejecuta efectos dos veces en desarrollo; la carga inicial de usuarios y la restauración de sesión deben ser idempotentes.
- El `AuthProvider` debe exponer al menos: `status`, `user`, `role`, `login`, `logout`, `revalidate`, `hasPermission`.

---

## D. Plan de implementación por fases

### Fase 0 — Resolución de decisiones y preparación

**Objetivo:** cerrar las decisiones de la sección I y preparar el terreno sin implementar lógica funcional.

**Actividades:**

- Confirmar estrategia de almacenamiento, semilla, credenciales, duración de token, alcance de exportación y secciones administrativas.
- Confirmar si se agregará un framework de pruebas.
- Revisar que no existan cambios locales en el repositorio antes de empezar.
- Definir los datos semilla definitivos (sin datos personales reales).

**Archivos:** ninguno de código; eventualmente este documento.

**Dependencias:** ninguna.

**Resultado esperado:** decisiones cerradas y criterios de aceptación ajustados.

**Criterios de aceptación:**

- Todas las preguntas bloqueantes de la sección I tienen respuesta.
- No hay contradicciones entre la matriz y las funcionalidades existentes.

---

### Fase 1 — Modelo de dominio, permisos y repositorio de usuarios

**Objetivo:** crear la base tipada y la persistencia simulada de usuarios.

**Actividades:**

- Crear `src/types/auth.ts` con `Role`, `Permission`, `UserStatus`, `UserRecord`, `PublicUser`, `Session`.
- Crear `src/auth/roles.ts` con etiquetas legibles y la matriz rol → permisos.
- Crear `src/auth/permissions.ts` con constantes, `hasPermission` y helpers puros.
- Crear `public/users.json` con la semilla acordada.
- Crear `src/services/usersRepository.ts`:
  - Carga de semilla con `fetch("/users.json")`.
  - Lectura/escritura del overlay en `localStorage`.
  - Merge por id.
  - `listUsers`, `findById`, `findByEmail`, `createUser`, `updateUser`, `setStatus`, `resetToSeed`.
  - Validación de esquema y manejo de errores de cuota/JSON corrupto.
- Añadir pruebas unitarias puras si se aprueba el framework (Fase 8).

**Archivos nuevos/modificados:**

- Nuevos: `src/types/auth.ts`, `src/auth/roles.ts`, `src/auth/permissions.ts`, `src/services/usersRepository.ts`, `public/users.json`.
- No se modifica todavía `App.tsx` ni las páginas.

**Dependencias:** Fase 0.

**Resultado esperado:** se pueden leer usuarios semilla, crear/editar usuarios y evaluar permisos sin integrarlos aún a la UI.

**Criterios de aceptación:**

- El repositorio carga la semilla correctamente y falla con un error claro si el JSON no existe o es inválido.
- Las altas/ediciones sobreviven a una recarga de página.
- La semilla nunca se modifica.
- `hasPermission` devuelve exactamente los valores de la matriz.
- `npm run build` y `npm run lint` pasan.

---

### Fase 2 — Servicio de autenticación y sesión

**Objetivo:** implementar login, token, restauración, revalidación y logout.

**Actividades:**

- Crear `src/services/authService.ts`:
  - `login(email, password)`.
  - `logout()`.
  - `readSession()`.
  - `validateSession()` / `revalidateSession()`.
  - Codificación/decodificación Base64URL del token.
  - Checksum simulado y verificación de expiración.
  - Comparación de credenciales según la decisión adoptada.
- Crear `src/context/authContextValue.ts`, `src/context/AuthContext.tsx`, `src/context/useAuth.ts`.
- Integrar `AuthProvider` en `src/main.tsx`.
- Manejar estados: `loading`, `authenticated`, `unauthenticated`, error de carga de semilla.
- Revalidar en arranque, `visibilitychange` y evento `storage`.
- Limpiar `sessionStorage` en logout.
- Exponer `revalidate()` para que la administración pueda refrescar tras cambios.

**Archivos nuevos/modificados:**

- Nuevos: `src/services/authService.ts`, `src/context/authContextValue.ts`, `src/context/AuthContext.tsx`, `src/context/useAuth.ts`.
- Modificado: `src/main.tsx`.

**Dependencias:** Fase 1.

**Resultado esperado:** login/logout funcional a nivel de servicio y contexto, sin pantalla completa todavía.

**Criterios de aceptación:**

- Login correcto crea token en `sessionStorage` y estado autenticado.
- Login incorrecto devuelve mensaje genérico y no crea token.
- Usuario inactivo no puede iniciar sesión.
- Recargar la página restaura la sesión desde `sessionStorage`.
- Token expirado o manipulado se rechaza.
- Logout elimina el token y deja el estado no autenticado.
- No se almacena la contraseña en el token ni en el estado público.

---

### Fase 3 — Pantalla de Login y guard de rutas

**Objetivo:** incorporar la pantalla de acceso y proteger la navegación por hash.

**Actividades:**

- Crear `src/pages/Login.tsx` con el estilo visual del dashboard:
  - Formulario de correo y contraseña.
  - Estado de carga y error.
  - Mensaje de advertencia de autenticación simulada.
  - Opcional: credenciales de demostración visibles si se decide.
- Crear `src/auth/routes.ts` con el registro central de rutas y permisos.
- Refactorizar `App.tsx` para:
  - Consumir `useAuth`.
  - Mostrar carga mientras se restaura la sesión.
  - Mostrar `Login` si no hay sesión.
  - Filtrar `TABS` por permisos.
  - Validar el hash en carga inicial y en `hashchange`.
  - Renderizar `AccessDenied` en rutas denegadas.
  - Preservar la navegación por teclado y la accesibilidad existentes.
- Crear `src/components/guards/PermissionGate.tsx` y `AccessDenied.tsx`.
- Añadir redirección posterior al login (`returnTo`) si se accedió a una URL protegida.

**Archivos nuevos/modificados:**

- Nuevos: `src/pages/Login.tsx`, `src/auth/routes.ts`, `src/components/guards/PermissionGate.tsx`, `src/components/guards/AccessDenied.tsx`.
- Modificado: `src/App.tsx`.

**Dependencias:** Fase 2.

**Resultado esperado:** sin sesión solo se ve Login; con sesión se ven las pestañas permitidas; una URL directa no permitida no renderiza contenido protegido.

**Criterios de aceptación:**

- Sin sesión, `#predicciones` no muestra la página de predicciones.
- Con rol Ciudadano, las pestañas de Predicciones y Administración no aparecen.
- Con rol Analista, aparecen las analíticas pero no las administrativas.
- Con rol Administrador, aparecen todas.
- Un hash desconocido normaliza a una pestaña permitida.
- La navegación por teclado sigue funcionando.
- El foco y los `aria-*` de tablist/tabpanel se conservan.

---

### Fase 4 — Adaptación de la interfaz existente a roles

**Objetivo:** aplicar la matriz dentro de las páginas y la cabecera.

**Actividades:**

- Añadir `UserMenu` a la cabecera de `App.tsx`: nombre, rol, logout.
- Ocultar/bloquear en `CrimeTypes.tsx` el KPI de arrestos y `ArrestChart` para quien no tenga `arrests.view`.
- Ocultar/bloquear en `Geographic.tsx`:
  - KPI `rate`.
  - `RatesTable`.
  - Métrica `rate` de `ChoroplethMap` (pasar una prop o usar `useCan` dentro del mapa).
- Mantener en `Overview`, `Temporal`, `About` el acceso para los tres roles.
- Ajustar el layout cuando se oculten tarjetas de dos columnas para evitar huecos.
- Añadir avisos o estados vacíos cuando una funcionalidad esté restringida (si se decide mostrar un placeholder en lugar de ocultar).
- Revisar textos de `About` que mencionen tasas: pueden quedar como definición metodológica, pero no deben mostrar datos restringidos.
- Añadir la indicación de “entorno simulado” donde corresponda.

**Archivos modificados:**

- `src/App.tsx`.
- `src/pages/CrimeTypes.tsx`.
- `src/pages/Geographic.tsx`.
- `src/components/charts/ChoroplethMap.tsx`.
- Posiblemente `src/components/KpiRow.tsx` si se opta por filtrar KPIs por permiso a nivel de componente.
- Nuevo: `src/components/UserMenu.tsx`.

**Dependencias:** Fase 3.

**Resultado esperado:** cada rol ve únicamente las funcionalidades que le corresponden, incluyendo accesos directos por URL.

**Criterios de aceptación:**

- Ciudadano no ve arrestos, tasas por 100.000, predicciones ni administración.
- Analista ve todas las analíticas, pero no administración.
- Administrador ve todo.
- Las páginas existentes siguen funcionando para los roles permitidos.
- No hay elementos visuales rotos al ocultar tarjetas.

---

### Fase 5 — Gestión de usuarios (Administrador)

**Objetivo:** permitir al Administrador consultar, crear, editar, cambiar rol y activar/desactivar usuarios.

**Actividades:**

- Crear `src/pages/Users.tsx`.
- Crear `src/components/admin/UserTable.tsx` y `src/components/admin/UserForm.tsx`.
- Integrar `usersRepository` y `AuthProvider.revalidate()`.
- Añadir la pestaña `usuarios` solo para Administrador.
- Implementar validaciones y mensajes de error.
- Implementar confirmación para desactivar y para reiniciar datos.
- Impedir que el Administrador se bloquee a sí mismo o deje el sistema sin administradores activos.
- Refrescar la sesión si el usuario autenticado se edita a sí mismo.
- Manejar el evento `storage` para reflejar cambios de otra pestaña.

**Archivos nuevos/modificados:**

- Nuevos: `src/pages/Users.tsx`, `src/components/admin/UserTable.tsx`, `src/components/admin/UserForm.tsx`.
- Modificados: `src/App.tsx` (registro de ruta y pestaña), `src/auth/routes.ts`, `src/services/usersRepository.ts` si faltan operaciones.

**Dependencias:** Fases 1, 2, 3 y 4.

**Resultado esperado:** el Administrador gestiona usuarios de forma persistente dentro del navegador.

**Criterios de aceptación:**

- Crear un usuario lo agrega a la tabla y sobrevive a una recarga.
- Editar nombre/correo/rol/estado se refleja y persiste.
- El correo duplicado se rechaza.
- Un usuario desactivado no puede iniciar sesión.
- Un Analista o Ciudadano no pueden acceder a `#usuarios` ni a las acciones de gestión.
- El último Administrador activo no puede desactivarse ni degradarse.
- Los cambios de rol del usuario actual se reflejan tras revalidar.

---

### Fase 6 — Exportación de resultados

**Objetivo:** permitir a Analista/Administrador descargar resultados de consulta.

**Actividades:**

- Crear `src/utils/csv.ts`.
- Crear `src/components/ExportButton.tsx`.
- Integrar botones en las páginas y tarjetas que se decidan (I.9).
- Pasar los datos ya cargados por los hooks existentes.
- Aplicar `PermissionGate` con `export.results`.
- Definir nombres de archivo con fecha y filtros activos.
- Manejar estados sin datos y errores.

**Archivos nuevos/modificados:**

- Nuevos: `src/utils/csv.ts`, `src/components/ExportButton.tsx`.
- Modificados: páginas seleccionadas (`Overview`, `CrimeTypes`, `Temporal`, `Geographic`, `Predictions`) y/o `ChartCard.tsx` si se añade una acción reutilizable.

**Dependencias:** Fases 3 y 4.

**Resultado esperado:** Analista/Administrador descargan CSV; Ciudadano no ve la opción.

**Criterios de aceptación:**

- El CSV se descarga con encabezados correctos y datos del periodo filtrado.
- Los valores con comas, comillas o saltos de línea se escapan correctamente.
- Ciudadano no ve ni puede invocar la exportación desde la interfaz.
- No se exportan credenciales ni datos sensibles de usuarios.

---

### Fase 7 — Estado del sistema y configuración administrativa

**Objetivo:** incorporar las secciones administrativas solicitadas de forma simulada.

**Actividades:**

- Crear `src/pages/SystemStatus.tsx` y `src/pages/Settings.tsx`.
- Añadir las pestañas `sistema` y `configuracion` para Administrador.
- Mostrar métricas simuladas del sistema y del repositorio de usuarios.
- Persistir la configuración en `localStorage` con clave versionada.
- Implementar acciones de mantenimiento con confirmación.
- Documentar en la propia UI que son datos simulados.

**Archivos nuevos/modificados:**

- Nuevos: `src/pages/SystemStatus.tsx`, `src/pages/Settings.tsx`, posiblemente `src/services/settingsRepository.ts`.
- Modificados: `src/App.tsx`, `src/auth/routes.ts`.

**Dependencias:** Fases 1, 2, 3 y 5.

**Resultado esperado:** el Administrador dispone de las secciones solicitadas, con contenido coherente y claramente simulado.

**Criterios de aceptación:**

- Solo Administrador puede abrir `#sistema` y `#configuracion`.
- Las métricas mostradas no rompen la app si la semilla o las APIs fallan.
- La configuración persiste tras recargar.
- Las acciones de reinicio piden confirmación.
- La UI indica que el entorno es demostrativo.

---

### Fase 8 — Pruebas, accesibilidad y cierre

**Objetivo:** verificar el comportamiento completo y dejar el proyecto en estado compilable y mantenible.

**Actividades:**

- Ejecutar la estrategia de pruebas de la sección G.
- Revisar accesibilidad de Login, menú de usuario, formularios, tablas y estados de error.
- Revisar responsive de la cabecera y las pestañas adicionales.
- Ejecutar `npm run lint` y `npm run build`.
- Si se aprueba, agregar Vitest/Testing Library y los scripts correspondientes.
- Revisar que no se haya modificado ningún archivo fuera del alcance.
- Añadir una nota breve de limitaciones de seguridad en la UI o documentación del proyecto, si se autoriza.

**Archivos:** los de fases anteriores y los archivos de prueba/configuración que se aprueben.

**Dependencias:** todas las fases anteriores.

**Resultado esperado:** funcionalidad completa verificada y sin errores de compilación/lint.

**Criterios de aceptación:**

- `npm run lint` sin errores.
- `npm run build` exitoso.
- Checklist manual de la sección G completada.
- No hay dependencias nuevas sin aprobación.
- No se modificó `public/geo` ni los endpoints existentes.

---

## E. Matriz de autorización

### E.1. Matriz de referencia (fuente de verdad)

| Funcionalidad | Ciudadano | Analista | Administrador |
|---|:---:|:---:|:---:|
| Consultar dashboard general | Sí | Sí | Sí |
| Aplicar filtros básicos | Sí | Sí | Sí |
| Consultar indicadores descriptivos | Sí | Sí | Sí |
| Consultar análisis temporal y geográfico | Sí | Sí | Sí |
| Consultar pronósticos y métricas del modelo | No | Sí | Sí |
| Consultar tasas por cada 100.000 habitantes | No | Sí | Sí |
| Exportar resultados de consultas | No | Sí | Sí |
| Gestionar usuarios y roles | No | No | Sí |
| Consultar estado del sistema | No | No | Sí |
| Administrar configuración del sistema | No | No | Sí |

### E.2. Traducción a la implementación

- Cada fila se representa con una constante de `src/auth/permissions.ts`.
- La matriz se implementa una sola vez en `src/auth/roles.ts`; no se repite en componentes.
- Las rutas declaran su permiso en `src/auth/routes.ts`.
- Los componentes usan `useCan(permission)` o `<PermissionGate permission={...}>`.
- Los servicios de acción (crear usuario, exportar) vuelven a comprobar el permiso antes de ejecutar, aunque el botón ya esté oculto.
- Las pruebas unitarias deben recorrer la matriz completa para evitar regresiones.

### E.3. Funcionalidades derivadas que requieren confirmación

- **Arrestos:** la matriz no tiene una fila explícita, pero la descripción del Analista incluye “consultar análisis de arrestos”. Se propone `arrests.view` solo para Analista/Administrador. Confirmar si el Ciudadano debe seguir viendo el KPI de arrestos como indicador descriptivo o no.
- **Filtros avanzados:** la descripción del Analista los menciona, pero no existen en la interfaz actual. Se propone no inventar filtros nuevos sin definir qué parámetros admite la API. Confirmar si se implementarán y con qué campos.
- **Administrador y análisis:** la descripción del Administrador enumera pronósticos, métricas, tasas y exportación; se asume que también conserva todos los permisos de consulta del dashboard, aunque la matriz no lo repita fila por fila.

---

## F. Cambios en la interfaz

### F.1. Cabecera y navegación

| Elemento actual | Cambio propuesto | Roles afectados |
|---|---|---|
| Cabecera con título y totales (`App.tsx:102-130`) | Añadir `UserMenu` con nombre, rol y logout | Todos los autenticados |
| Tablist fijo de seis pestañas (`App.tsx:143-175`) | Generar pestañas desde el registro de rutas filtrado por permisos | Todos |
| Sin pestañas administrativas | Añadir `Usuarios`, `Estado del sistema`, `Configuración` | Solo Administrador |
| Sin pantalla de acceso | Nueva `Login.tsx` | Público |
| Sin estado de carga de sesión | Pantalla de carga inicial | Todos |
| Sin estado de acceso denegado | Nuevo `AccessDenied.tsx` | Todos |

### F.2. Páginas existentes

| Página | Cambio | Ciudadano | Analista | Administrador |
|---|---|---|---|---|
| `Overview.tsx` | Sin cambios funcionales; opcional botón de exportación | Ve todo | Ve todo + exporta | Ve todo + exporta |
| `CrimeTypes.tsx` | Ocultar KPI `arrest` y `ArrestChart` sin `arrests.view`; ajustar layout | Ve tipos, armas y grupos | Ve todo | Ve todo |
| `Temporal.tsx` | Sin cambios funcionales; opcional exportación | Ve todo | Ve todo + exporta | Ve todo + exporta |
| `Geographic.tsx` | Ocultar KPI `rate`, `RatesTable` y métrica de tasa del mapa | Ve mapa por conteo y hotspots | Ve todo + exporta | Ve todo + exporta |
| `Predictions.tsx` | Ruta completa restringida a `forecast.view` | No accede | Accede | Accede |
| `About.tsx` | Sin cambios; opcional mención a roles | Ve todo | Ve todo | Ve todo |

### F.3. Páginas nuevas

| Página | Contenido | Permiso |
|---|---|---|
| `Login.tsx` | Formulario de acceso, error, aviso de simulación | Pública |
| `Users.tsx` | Listado, búsqueda, alta, detalle, edición, rol, estado | `users.manage` |
| `SystemStatus.tsx` | Estado simulado, métricas de usuarios, sesión, almacenamiento | `system.status` |
| `Settings.tsx` | Configuración simulada y reinicio de datos | `system.settings` |

### F.4. Componentes nuevos

- `UserMenu`: identidad y logout.
- `PermissionGate`: renderizado condicional.
- `AccessDenied`: estado 403 de interfaz.
- `ExportButton`: descarga CSV.
- `UserTable` y `UserForm`: administración de usuarios.
- Posible `ErrorBoundary` o estado de error de carga de usuarios si se considera necesario.

### F.5. Criterios visuales

- Usar los tokens de `src/index.css` (`bg`, `surface`, `border`, `primary`, `text`, `muted`, `bad`, etc.).
- Reutilizar `Card` y `ChartCard` para mantener la densidad visual.
- Mantener la indentación de 3 espacios y el estilo de clases Tailwind existente.
- No introducir una librería de UI, modales o iconos.
- Mantener el foco visible y los `aria-*` existentes.
- Asegurar que las pestañas adicionales no rompan el scroll horizontal en móvil.

---

## G. Estrategia de pruebas

### G.1. Situación actual

No hay framework de pruebas ni script `test`. Las únicas verificaciones disponibles son `npm run lint` y `npm run build`. Por tanto, la estrategia debe elegir entre:

- **Opción A (mínima, sin dependencias):** checklist manual + lint + build.
- **Opción B (recomendada):** agregar Vitest + `@testing-library/react` + `jsdom` en la fase de implementación y escribir pruebas unitarias/componentes para la lógica crítica.

La decisión queda en I.12. En cualquier caso, las pruebas manuales son obligatorias para los flujos de UI.

### G.2. Pruebas unitarias propuestas

- `hasPermission` para cada rol y cada permiso de la matriz.
- Merge de usuarios semilla + overlay.
- Creación/edición/desactivación de usuarios.
- Validación de correo único y normalización.
- Codificación/decodificación del token.
- Token expirado, malformado o con checksum incorrecto.
- Escape y serialización CSV.
- Normalización de hash y resolución de ruta permitida.

### G.3. Pruebas de componentes/integración propuestas

- Login exitoso y fallido.
- Login de usuario inactivo.
- Mensaje de error genérico para credenciales inválidas.
- Restauración de sesión al montar con token válido.
- Logout limpia `sessionStorage` y la UI.
- `PermissionGate` muestra/oculta según rol.
- `App` filtra pestañas según rol.
- Acceso directo por hash a ruta denegada.
- Formulario de usuario: validaciones y persistencia.
- ExportButton no visible para Ciudadano.

### G.4. Checklist manual obligatorio

1. **Login correcto:** iniciar sesión con cada rol semilla; verificar redirección y nombre/rol en cabecera.
2. **Login incorrecto:** correo inexistente, contraseña incorrecta, campos vacíos; verificar mensaje y que no se cree sesión.
3. **Usuario inactivo:** intentar login; verificar rechazo.
4. **Sesión:** recargar la página; verificar que la sesión se mantiene. Abrir una pestaña nueva; verificar que `sessionStorage` no se comparte y se pide login.
5. **Expiración:** manipular o simular un token expirado; verificar cierre de sesión/rechazo.
6. **Logout:** verificar borrado de token, vuelta a Login y limpieza de caché/filtros.
7. **Rutas:** probar `#resumen`, `#tipos`, `#temporal`, `#geografico`, `#predicciones`, `#metodologia`, `#usuarios`, `#sistema`, `#configuracion` con cada rol.
8. **URL directa denegada:** entrar como Ciudadano a `#predicciones`; verificar que no se renderiza el contenido.
9. **Restricciones por rol:** comprobar KPIs, gráficos y botones de la sección F.
10. **Crear usuario:** como Administrador, crear un usuario de cada rol; cerrar sesión e iniciar con él.
11. **Editar usuario:** cambiar nombre/correo/rol/estado; verificar persistencia tras recarga.
12. **Correo duplicado:** verificar rechazo.
13. **Desactivar usuario:** verificar que no puede iniciar sesión y que una sesión activa se invalida en la siguiente revalidación.
14. **Autoprotección del Administrador:** intentar desactivar/rebajar al último administrador; verificar bloqueo.
15. **Persistencia:** recargar y verificar usuarios creados/editados; limpiar `localStorage` y verificar que vuelve la semilla.
16. **Exportación:** como Analista/Administrador, descargar CSV y abrirlo; verificar columnas, datos filtrados y escape. Como Ciudadano, verificar que no existe la opción.
17. **Estado y configuración:** como Administrador, abrir ambas secciones, cambiar configuración, recargar y verificar persistencia; como otros roles, verificar denegación.
18. **Errores de red:** simular fallo de `fetch("/users.json")` y de APIs; verificar mensajes claros y que la app no queda en blanco.
19. **Accesibilidad:** navegación por teclado en Login, tablist y formularios; foco visible; etiquetas de campos; anuncios de error.
20. **Responsive:** cabecera, menú y pestañas en anchos móviles.

### G.5. Comandos de verificación

```bash
npm run lint
npm run build
```

Si se aprueba Vitest:

```bash
npm test
```

No se debe asumir que `npm test` existe hasta que se agregue el script.

### G.6. Datos de prueba y limpieza

- Usar los usuarios semilla definidos en la Fase 0.
- Antes de cada prueba manual, documentar cómo limpiar `localStorage` y `sessionStorage` (DevTools → Application → Storage).
- Las pruebas automatizadas deben limpiar ambos storages y mockear `fetch` en `beforeEach`.
- No usar datos personales reales en `public/users.json`.

---

## H. Riesgos y limitaciones

### H.1. Riesgos de seguridad

| Riesgo | Impacto | Mitigación / decisión |
|---|---|---|
| La autenticación es solo frontend | Cualquiera puede leer/modificar el almacenamiento y el código | Documentarlo como simulación; no presentarlo como seguridad real |
| Credenciales en el cliente | Exposición de contraseñas/hashes | No usar datos reales; idealmente hash con sal, aunque sigue siendo reversible por fuerza bruta |
| Token falsificable | Escalada de privilegios manipulando `sessionStorage` | Checksum solo detecta manipulación accidental; no hay firma secreta posible en cliente |
| XSS | Robo de sesión y datos | No introducir `dangerouslySetInnerHTML`; mantener dependencias; no almacenar más de lo necesario |
| Endpoints públicos | El control de UI no protege los datos | Aclarar que la autorización real requeriría backend; no prometer seguridad |
| Exportación de datos | Descarga no autorizada si se conoce la función | Permiso de UI; no hay protección real sin backend |

### H.2. Riesgos técnicos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| `public/users.json` es de solo lectura | No se pueden persistir altas directamente | Semilla + `localStorage` (o IndexedDB) |
| Concurrencia entre pestañas | Pérdida de cambios por “última escritura gana” | Merge por id; revalidar en evento `storage`; advertir en la UI |
| Cuota de `localStorage` | Fallo al guardar | Manejar `QuotaExceededError`; usuarios son pocos |
| JSON corrupto o versión antigua | App sin usuarios | Validación de esquema, versión y opción de reinicio |
| `sessionStorage` por pestaña | Nueva pestaña sin sesión | Documentarlo; no usar `localStorage` para el token si el requisito exige `sessionStorage` |
| Token y rol desincronizados | Permisos obsoletos tras cambiar rol | Revalidar contra el repositorio; usar el rol actual, no solo el claim |
| Usuario desactivado con sesión activa | Acceso residual | Revalidar en navegación, `storage` y `visibilitychange` |
| Bloqueo del último administrador | Pérdida de acceso administrativo | Validación en el formulario/servicio |
| React StrictMode duplica efectos | Cargas dobles o sesiones inconsistentes | Inicialización idempotente; evitar efectos con efectos secundarios no controlados |
| Caché de TanStack Query entre usuarios | Datos de una sesión anterior visibles | `queryClient.clear()` en logout/cambio de usuario |
| Filtros persistentes entre usuarios | Confusión o fuga de contexto | Resetear filtros o remontar el shell autenticado |
| Sin pruebas automatizadas | Regresiones en permisos | Agregar pruebas o checklist estricto |
| Cambios en la API de datos | Funcionalidades existentes o exportación fallan | No modificar `api/client.ts`; manejar errores con `ChartState` |

### H.3. Limitaciones funcionales

- No hay recuperación de contraseña ni cambio de contraseña por correo.
- No hay bloqueo por intentos fallidos ni CAPTCHA.
- No hay auditoría de acciones administrativas.
- No hay sincronización en tiempo real entre pestañas para `sessionStorage`.
- El estado del sistema y la configuración son simulados; no reflejan infraestructura real.
- La exportación depende de los datos que ya expone la API; no se pueden exportar datos que la API no entregue.
- La distinción “filtros básicos/avanzados” queda limitada a lo que exista o se decida implementar.

---

## I. Preguntas pendientes

Las siguientes decisiones deben resolverse antes de implementar. Se indica la recomendación para no bloquear el análisis, pero **no se asumen como definitivas**.

### I.1. ¿El dashboard exige login para todos los roles?

**Por qué:** determina si el Ciudadano es un usuario autenticado o un visitante anónimo.

- **Opción A (recomendada):** todo el dashboard requiere login; el rol Ciudadano se obtiene con una cuenta semilla.
- **Opción B:** el dashboard general es público y el login solo habilita funciones avanzadas/administrativas.

**Impacto:** guard de rutas, pantalla inicial, visibilidad de la cabecera y gestión de sesión.

### I.2. ¿Qué estrategia de persistencia de usuarios se adopta?

- **A (recomendada):** `public/users.json` como semilla + `localStorage` como overlay.
- **B:** IndexedDB.
- **C:** solo memoria.

**Por qué:** `public/users.json` no se puede escribir desde el navegador. La opción A es la más simple y coherente con el proyecto; B es más robusta pero sobredimensionada.

### I.3. ¿Cómo se almacenan las credenciales?

- **A:** contraseña en texto plano en la semilla y en `localStorage` (más simple, explícitamente insegura).
- **B (recomendada):** `passwordHash` con SHA-256 y sal estática o por usuario, usando Web Crypto (`crypto.subtle`).
- **C:** otro mecanismo simulado (por ejemplo, una pregunta secreta).

**Por qué:** afecta el esquema de `users.json`, el login asíncrono y la creación de usuarios. Ninguna opción es segura en el cliente.

### I.4. ¿Qué usuarios semilla debe haber?

Propuesta mínima:

```text
admin@demo.local     / Admin123!     / admin   / active
analista@demo.local  / Analista123!  / analyst / active
ciudadano@demo.local / Ciudadano123! / citizen / active
```

**Por qué:** se necesitan cuentas para probar cada rol y demostrar el flujo. Se deben confirmar correos, nombres y si las contraseñas serán visibles en la pantalla de Login.

### I.5. ¿Cuánto dura el token y cómo se renueva?

- **A (recomendada):** 8 horas, sin renovación automática.
- **B:** 30–60 minutos.
- **C:** sin expiración explícita; vive mientras dure la pestaña.

**Por qué:** define `exp`, el comportamiento al recargar y las pruebas de expiración. `sessionStorage` ya limita la vida al cierre de la pestaña.

### I.6. ¿Se pueden editar/desactivar los usuarios semilla?

- **A (recomendada):** sí, mediante overlay en `localStorage`; se puede reiniciar a la semilla.
- **B:** las semillas son inmutables; solo se gestionan usuarios nuevos.

**Por qué:** afecta el algoritmo de merge y la utilidad de la gestión de usuarios. También hay que decidir si “eliminar” es borrar o desactivar; se recomienda desactivar.

### I.7. ¿Qué son exactamente los “filtros básicos” y los “filtros avanzados”?

- **A (recomendada):** los filtros actuales (fecha, tipo, community area) son básicos; no se añaden filtros avanzados en esta tarea.
- **B:** se añaden filtros avanzados nuevos para Analista/Administrador (requiere definir campos y soporte de la API).

**Por qué:** la interfaz actual no distingue niveles de filtros. Sin esta definición no se puede implementar el permiso `filters.advanced`.

### I.8. ¿El análisis de arrestos debe restringirse a Analista/Administrador?

- **A (recomendada):** sí; el Ciudadano no ve el KPI de arrestos ni `ArrestChart`.
- **B:** el KPI y el gráfico son indicadores descriptivos visibles para todos.

**Por qué:** la matriz no incluye una fila de arrestos, pero la descripción del Analista sí menciona “consultar análisis de arrestos”. Hay que resolver la contradicción.

### I.9. ¿Qué debe incluir la exportación de resultados?

Definir:

- Páginas con botón de exportación.
- Conjunto de datos por página.
- Formato (CSV recomendado; ¿también Excel/JSON?).
- Separador y codificación (CSV con coma o punto y coma; UTF-8 con BOM recomendado).
- Nombre de archivo.
- Si debe respetar los filtros activos (recomendado: sí).
- Si el Ciudadano debe ver la opción deshabilitada o no verla (recomendado: no verla).

**Por qué:** no existe implementación previa y el alcance puede crecer mucho.

### I.10. ¿Qué debe mostrar “Estado del sistema”?

- **A (recomendada):** estado simulado con métricas del repositorio de usuarios, sesión actual, almacenamiento y versión de la app.
- **B:** además, comprobación real de conectividad contra `VITE_API_URL` y `VITE_PREDICT_API_URL`.
- **C:** solo un panel estático “Operativo”.

**Por qué:** no hay backend de estado; hay que evitar prometer métricas reales.

### I.11. ¿Qué configuración administrativa debe existir?

Definir qué ajustes son editables y qué efecto tienen. Propuesta mínima:

- Nombre visible de la app.
- Duración de sesión para nuevas sesiones.
- Banner de entorno de demostración.
- Reinicio de usuarios a la semilla.

**Por qué:** “administrar la configuración del sistema” es ambiguo sin backend. Debe acotarse para no inventar funcionalidades.

### I.12. ¿Se puede agregar un framework de pruebas?

- **A (recomendada):** sí, Vitest + Testing Library + jsdom en la fase de implementación.
- **B:** no; solo checklist manual y `lint`/`build`.

**Por qué:** el repositorio no tiene infraestructura de pruebas. Agregar dependencias es una decisión que afecta `package.json` y el flujo de CI.

### I.13. ¿Qué comportamiento debe tener una URL directa sin permiso?

- **A (recomendada):** mostrar `AccessDenied` (403 de interfaz) y mantener la URL.
- **B:** redirigir a la primera pestaña permitida con un aviso.

**Por qué:** afecta la UX y las pruebas de acceso directo por hash.

### I.14. ¿Qué reglas de validación y protección debe tener la gestión de usuarios?

Confirmar:

- Correo único y normalizado.
- Longitud mínima de contraseña.
- Permitir o no cambiar el correo.
- Impedir desactivar/rebajar al último Administrador activo (recomendado).
- Impedir que un Administrador se desactive a sí mismo (recomendado).
- Borrado físico vs. desactivación (recomendado: desactivación).

**Por qué:** son reglas de negocio que no se pueden inferir del código.

### I.15. ¿Se debe mostrar un aviso permanente de que la autenticación es simulada?

- **A (recomendada):** sí, al menos en Login y en las secciones administrativas.
- **B:** solo en documentación interna.

**Por qué:** evita presentar el mecanismo como seguridad real.

---

## J. Orden recomendado de ejecución

1. Resolver I.1–I.9 e I.12–I.15.
2. Fase 1: modelo, permisos y repositorio.
3. Fase 2: auth y sesión.
4. Fase 3: Login y guard de rutas.
5. Fase 4: adaptación visual de las páginas.
6. Fase 5: gestión de usuarios.
7. Fase 6: exportación.
8. Fase 7: estado y configuración.
9. Fase 8: pruebas, accesibilidad y cierre.

Este orden permite validar primero la base de datos simulada y los permisos, luego la sesión, y finalmente las funcionalidades que dependen de ellas. Las fases 5, 6 y 7 dependen de que la autenticación y el control de acceso ya funcionen, por lo que no deben adelantarse.
