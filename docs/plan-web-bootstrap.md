# Plan de arranque — Web (bootstrap)

> Para la sesión local de Claude Code, contra un repo nuevo (sugerido: `nodorapp/web`).
> Leer primero `platform-docs/adr/0038` a `0041` — son la fuente de verdad de las decisiones;
> esto es solo la secuencia, igual que `plan.md` en `nodorapp/api` y
> `docs/plan-mobile-bootstrap.md` en `nodorapp/mobile`.

**Decisiones ya tomadas:** monorepo con dos apps (`apps/marketing` Astro, `apps/console`
Vite+React+React Router); sin soporte offline; auth Firebase **solo Google** + exchange por el
mismo `/auth/login` del backend; alcance v1 = consola de admin/oficina (orgs, proyectos,
usuarios/roles, billing, tickets, reportes de solo lectura) — nada de captura de campo.

**Qué se reusa de mobile, como vocabulario, no como código Dart traducido literal:** la
taxonomía de fallas (`ConnectionFailure/ServerFailure/TimeoutFailure/UnauthorizedFailure/
CancelledFailure`), los nombres de rutas, y el manejo de los cuerpos de error inconsistentes
(texto plano vs JSON) que el backend Go ya demostró tener.

---

## Fase 0 — Monorepo y herramientas

- [x] Workspace (pnpm/turborepo o similar) con `apps/marketing`, `apps/console`,
      `packages/ui` (tokens/tema compartido, sin lógica de negocio).
- [x] `apps/marketing`: Astro mínimo, landing + entrada a login del console.
- [x] `apps/console`: Vite + React + React Router, esqueleto de rutas protegidas
      (`home`, `login`, `organizations`, `projectDetail`, ... — mismos nombres que mobile).
- [x] CI mínimo (lint + test) desde el día uno.

## Fase 1 — Auth (Firebase Google + exchange con el backend)

- [x] Firebase Auth web SDK, **solo proveedor Google**, sign-in por redirect.
- [x] Cliente HTTP (fetch wrapper o similar) que, tras el ID token de Firebase, llama
      `POST /auth/login` y guarda: access JWT en memoria (nunca `localStorage`), refresh token
      en `localStorage` (riesgo XSS aceptado y documentado en ADR-0039, a revisar antes de que
      el console maneje algo más sensible).
- [x] Refresco transparente del access token antes de expirar (TTL 15 min), mismo patrón que
      `TokenRefreshInterceptor` de mobile.
- [x] Logout real (invalida sesión del lado backend).
- [x] Rutas protegidas: redirigir a login si no hay sesión válida.
- [x] **Añadido fuera del plan original:** Docker para correr `web` en local igual que
      `nodorapp/api` (`docker-compose.yml` + `Dockerfile.dev` en la raíz, `make up`/`make down`).
      Deps se instalan una vez al build de la imagen, no en cada arranque (un `pnpm install` en
      runtime resultó frágil — corrompió el store de pnpm en este entorno); cada app monta su
      propio código fuente para hot-reload, con su `node_modules` protegido como volumen anónimo.
      Pendiente, fuera de esta fase: `apps/console/Dockerfile` es el Dockerfile de producción que
      trajo la plantilla de React Router y ya no aplica (asumía SSR con server propio; ADR-0038
      decidió SPA — `react-router.config.ts` ya se puso en `ssr: false` por esto) — a resolver
      cuando se defina el empaquetado de despliegue real.

**Pendiente de completar a mano, no bloqueante para seguir con Fase 2:** registrar una Web app en
el proyecto Firebase `nodorap-a1b67` (Firebase console > Project settings > Your apps > Add app >
Web) y llenar `apps/console/.env.example` → `.env` con las claves reales — sin esto el botón de
"Sign in with Google" falla, pero el resto de la Fase 1 (rutas protegidas, cliente HTTP, logout)
ya está escrito y probado.

## Fase 2 — Contexto de organización (sin headers, sin "último proyecto")

- [x] **Prerequisito de backend:** verificado contra `nodorapp/api` — el gap de ADR-0037 ya
      estaba cerrado (`GET /me`/`PATCH /me` exponen y persisten `current_organization_id` en la
      tabla `users`, `ProvisionDefaultOrganization` lo fija en el primer login). No hizo falta
      mockear nada. De paso se cerró un gap menor que la auditoría no pedía pero quedó a la
      vista: `UpdateMyProfile` no comprobaba que el caller fuera miembro de la organización que
      pasaba como `current_organization_id` (no es un hueco de seguridad — ADR-0037 ya dice que
      este campo nunca se usa para autorizar — pero no hay razón para dejarlo guardar basura).
      Se añadió el chequeo de membresía (`internal/organizations/service.go`), con sus tests.
- [x] Al login, leer `current_organization_id` y aterrizar ahí (`/` → `GET /me` → redirect a
      `/orgs/:orgId` o a `/organizations` si no hay ninguno); selector de organización en
      `/orgs/:orgId` y en `/organizations` que hace `PATCH /me` al cambiar.
- [x] Todo el ruteo de proyecto va por URL (`/orgs/:orgId/projects/:projectId`) — no hay
      concepto de "último proyecto" que recordar ni local ni sincronizado.
- [x] Todas las llamadas al API van con los ids en el path, nunca en headers custom (ya era así
      desde la Fase 1 — el cliente HTTP nunca adjunta un header de organización/proyecto).

**Nota:** `current_organization_id` deliberadamente no se cachea en ningún storage del lado web
(ni `localStorage` ni memoria persistida) — se relee de `GET /me` una vez por sesión, igual que
`ActiveOrgCubit` en mobile. Es el backend el único lugar que lo recuerda.

## Fase 3 — Taxonomía de fallas y cliente de datos compartido

- [x] Tipo `AppFailure` en TypeScript, espejando la de mobile. **Ya existía desde la Fase 1**
      (`core/http/app-failure.ts`), porque el wrapper de fetch lo necesitaba desde el día uno.
- [x] Wrapper de fetch que parsea los cuerpos de error inconsistentes del backend Go (texto
      plano vs JSON) hacia ese tipo. **También ya existía desde la Fase 1** (`core/http/client.ts`).
- [x] TanStack Query (`@tanstack/react-query`) configurado sobre ese wrapper para todo el
      estado de servidor: `core/query-client.ts` (un `QueryClient` que no reintenta
      `unauthorized`/`cancelled`, sí el resto), `<QueryClientProvider>` en `root.tsx`. El listado
      de organizaciones (Fase 2) es el primer consumidor real — `core/organizations/queries.ts`
      define la query, cada `clientLoader` la precarga con `queryClient.ensureQueryData` y el
      componente la lee con `useQuery` (con `initialData` del loader, para no perder el tipado
      no-undefined ni mostrar un parpadeo de carga). `core/organizations/active-org.ts` (Fase 2)
      queda **fuera** a propósito: espeja el `ActiveOrgCubit` de mobile, que tampoco usa un
      cache genérico, y sus reglas de "una vez por sesión, nunca persistido" chocarían con las
      de un cache de stale-while-revalidate en vez de beneficiarse de él.

## Fase 4 — Organizaciones y proyectos

- [x] Listado/creación/settings de organizaciones (`routes/organizations.tsx`,
      `routes/org-settings.tsx`).
- [x] Gestión de miembros y roles, reflejando en la UI la regla de techo de rol (ADR-0030).
      **Gap de backend cerrado primero**: mobile ya había documentado (`project_members_screen.
      dart`) que no podía construirse un selector de roles porque `GET /organizations/{id}/roles`
      exige `role.manage` y solo devuelve roles custom — quien gestiona miembros normalmente solo
      tiene `member.invite`/`project.manage_team`, no `role.manage`. Se agregaron dos endpoints
      nuevos de solo lectura: `GET /organizations/{orgId}/roles/assignable?scope=organization`
      (rbac, gateado por `role.manage` O `member.invite`) y `GET /projects/{id}/roles/assignable`
      (projects, gateado por `project.manage_team`, resuelve la organización dueña del proyecto),
      ambos devolviendo sistema + custom con `permission_keys`. El backend ya enforced el techo
      (`rbac.Service.RoleWithinCeiling`, usado por `projects.Service.AddMembership`/
      `UpdateMembershipRole`) — esto solo expone el catálogo para que la UI pre-filtre. El cliente
      web replica esa misma comparación de subconjunto de permisos en
      `core/rbac/roles-api.ts#isWithinCeiling` antes de ofrecer una opción en el selector.
      UI: `routes/org-members.tsx` (rol + remover + invitar), `routes/project-detail.tsx`
      (sección de miembros).
- [x] Listado/creación/settings de proyectos, membresías (`routes/projects-list.tsx`,
      `routes/project-detail.tsx`). Agregar un miembro de proyecto solo ofrece elegir entre los
      miembros de la organización dueña (no hay directorio de usuarios ni UI de organización
      vinculada todavía) — alcanzable sin romper el modelo: unirse vía organización vinculada
      sigue siendo posible por API, solo no tiene UI en esta fase.

**Nota:** no se verificó extremo a extremo contra un backend real corriendo (Postgres incluido) —
verificado con `go test`/`go build` en `api` y `typecheck`/`lint`/`test`/`build` en `web`; falta
probarlo en el navegador una vez haya credenciales de Firebase Web configuradas.

## Fase 5 — Billing

- [x] Vista de plan/entitlements (solo lectura contra `CheckEntitlement`). `CheckEntitlement` en sí
      no está expuesto por HTTP (ni en mobile se consume directo — confirmado leyendo
      `BillingScreen`'s propio comentario: "no hay una cifra de uso en vivo que mostrar"); la vista
      muestra lo que sí está expuesto: `GET /organizations/{id}/subscription` + `GET /plans`
      (plan actual, status, límites configurados). `routes/billing.tsx`.
- [ ] Generación de checkout links (solo rol `owner`, `billing.manage`). Implementado
      (`core/billing/billing-api.ts#createCheckoutLink`) y gateado en la UI igual que mobile:
      no hay endpoint que exponga "¿puedo administrar billing?", así que se infiere con
      `GET /organizations/{id}/members`'s `is_owner` del usuario actual — el backend sigue
      siendo la autoridad real (`billing.manage`, solo en el rol `owner` de la data semilla).
      **Sin probar contra Stripe real** (no hay claves de prueba configuradas en este entorno).
- [x] Redención: abrir el link en una pestaña normal del navegador (`window.open(url, "_blank")`
      tras `createCheckoutLink`) — no hay equivalente de "in-app browser" en web.

## Fase 6 — Tickets

- [x] Listado + respuesta de tickets de soporte (staff triage desde escritorio).
      `routes/tickets-list.tsx` (listar + crear), `routes/ticket-detail.tsx` (mensajes + responder
      + cerrar). Sin UI de adjuntos (cámara/galería) — mobile los tiene porque el ticket se abre
      ahí mismo donde ocurrió el problema; triage de escritorio es texto, y agregar el flujo de
      presigned-upload para esto no estaba pedido. `GET .../media` sigue disponible si hiciera
      falta más adelante.

## Fase 7 - Check Lists

- [x] Dashboards de check list base para check reports, existen antes de cualquier checklist.
      CRUD de plantillas (`ChecklistTemplate`, llamadas "checklist" en el código) con alcance de
      organización: listar (propias + plantillas master de la plataforma, de solo lectura),
      crear, editar (ADR-0027: un edit crea una nueva versión con id nuevo, no muta en sitio) y
      archivar. `routes/checklist-templates-list.tsx`, `routes/checklist-template-detail.tsx`.
      **Confirmado con el usuario**: un check report se crea clonando una plantilla en una nueva
      entidad (`checklists`/`checklist_items` en la base) — no es la plantilla misma ni queda
      ligado a sus ediciones futuras. Esa clonación (`POST /projects/{id}/checklists`) y el
      llenado de un check report quedan para la Fase 8 (Reportes), que es donde viven los check
      reports como tales — mobile mismo no tiene UI de autoría de plantillas, solo de llenado,
      así que esto es funcionalidad nueva en web, no un espejo de algo que ya existiera.

## Fase 8 — Reportes

- [x] Dashboards de observations/checkreports/minutes, con capacidad de escritura (no solo
      lectura, **confirmado con el usuario**; ver ADR-0040, sección Consequences, actualizada
      para registrar esta confirmación en vez de abrir una ADR nueva, ya que el propio ADR-0040
      dejaba el alcance "solo lectura" marcado como supuesto sin confirmar).
      Por proyecto (`orgs/:orgId/projects/:projectId/...`), con un enlace desde
      `project-detail.tsx`:
      - Observations: `routes/observations-list.tsx` (listar + crear field note),
        `routes/observation-detail.tsx` (editar comentario, ocultar).
      - Check reports: `routes/checkreports-list.tsx` (listar + crear clonando una plantilla de
        checklist de la organización), `routes/checkreport-detail.tsx` (llenar cada item con
        pass/fail + comentario, finalizar).
      - Minutes: `routes/minutes-list.tsx` (listar + crear con topic/points/participantes,
        eligiendo participantes entre los miembros del proyecto), `routes/minute-detail.tsx`
        (finalizar, firmar como el usuario actual).
      Fuera de esto: adjuntos de media (fotos en observations, el flujo de
      presigned-upload) y nuevas versiones de minutes/checklists — no pedidos y no construidos
      en esta pasada.

## Fase 9 — Pulido y verificación

- [x] Tests de los flujos críticos (auth, cambio de organización, billing).
      Se agregó `@testing-library/react`, `@testing-library/jest-dom` y `@testing-library/user-event`
      (no había infraestructura de render/interacción, solo el smoke test de Fase 0) — 16 tests:
      - `core/auth/guards.test.ts`: `requireAuth`/`redirectIfAuthenticated` redirigen según haya
        sesión o no (se prueba contra el `Response` que `redirect()` lanza, vía `session.ts`'s
        propios setters para que el snapshot cacheado quede en sync).
      - `core/organizations/active-org.test.ts`: `ensureActiveOrgLoaded` lee `GET /me` una sola
        vez y cachea, dedup de cargas concurrentes, `switchOrganization` persiste vía `PATCH /me`
        y actualiza el estado local, `resetActiveOrg` limpia para el próximo usuario (ADR-0037).
      - `routes/login.test.tsx`: botón de Google visible tras completar el chequeo de redirect
        pendiente, el click dispara `beginGoogleSignIn`, un redirect pendiente exitoso navega a
        `/`, un fallo muestra el mensaje de `describeFailure`.
      - `routes/billing.test.tsx`: el botón de upgrade solo existe para el owner (ADR-0021), y
        al usarlo se crea el checkout link y se abre en una pestaña nueva — nunca la URL cruda
        de Stripe.
      Todo mockeado a nivel de los módulos `core/*-api.ts` (nunca `fetch` global) — ningún test
      toca la red real.
- [x] Smoke test manual end-to-end contra el backend real en modo dev.
      Verificado: el backend real (`api`, local, puerto 8080) responde (`GET /plans` → 200); los
      13 paths de consola (`/`, `/login`, `/organizations`, `/orgs/:id`, `.../billing`,
      `.../tickets(/:id)`, `.../checklists(/:id)`, `.../projects/:id/{observations,checkreports,minutes}`)
      resuelven 200 contra el dev server en Docker sin error de servidor ni en los logs del
      contenedor. **No verificado**: el recorrido real autenticado (login con Google, cambiar de
      organización, ver/crear tickets, checklists, reportes, billing contra Stripe) — la extensión
      de Chrome de este entorno no está conectada, y aunque lo estuviera, el login real requiere
      las credenciales de Google del usuario, que no se deben introducir por esta vía. Ese
      recorrido manual lo tiene que hacer el usuario mismo.

## Diferido (fuera de este bootstrap)

- httpOnly cookie para el refresh token (hardening de ADR-0039, cuando el alcance lo amerite)
- Cualquier SSR/Node runtime — ninguna de las dos apps lo necesita hoy
