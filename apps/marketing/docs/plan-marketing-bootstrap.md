# Plan de arranque — Web/Marketing (SEO-first)

> Para la sesión local, dentro de `nodorapp/web`, carpeta `apps/marketing`. Leer primero
> ADR-0038 y ADR-0045. SEO es el único canal por ahora — nada de esto se pospone a "después del
> lanzamiento", debe estar bien desde el primer deploy.

**Decidido con el usuario (2026-12-22):** los 3 idiomas (`es`/`pt`/`en`) se lanzan a la vez,
por paridad con mobile/console (ya trilingües) — no español primero. Esto reestructura las
fases de contenido (Fase 1 en adelante) por **tipo de página**, no por idioma: cada página
nueva se escribe en los 3 idiomas antes de pasar a la siguiente, en vez de completar todo el
sitio en español y luego traducir en bloque.

**Decidido con el usuario, mismo día:** esta sesión cubre solo la Fase 0 (fundaciones
técnicas). Las páginas reales de contenido (Fase 1 en adelante) quedan para otra sesión —
investigación de keywords/copy sigue siendo trabajo de contenido, no de esta sesión.

## Fase 0 — Fundaciones técnicas (antes de cualquier página de contenido)

- [x] `apps/marketing` Astro, i18n routing nativo (`es`/`pt`/`en`, prefijo de path, `en` también
      prefijado — `i18n.routing.prefixDefaultLocale: true`). Páginas reales por idioma en
      `src/pages/{en,es,pt}/index.astro` en vez de una ruta dinámica `[locale]`: una ruta
      dinámica que coincide con los códigos de locale configurados choca con el ruteo i18n
      interno de Astro (building falla con "conflicts with higher priority route" para cada
      locale salvo el default) — carpetas literales por locale es el patrón que Astro
      realmente espera para sitios estáticos. Cada archivo de página es una envoltura de 2
      líneas; la lógica real vive en `src/components/pages/HomePage.astro` (una por tipo de
      página, no por idioma).
- [x] `@astrojs/sitemap` configurado, un sitemap cubriendo todos los locales (con el bloque
      `i18n` de la integración, así que cada URL ya trae sus `<xhtml:link>` de hreflang
      también dentro del sitemap, no solo en el `<head>`). La home "/" (selector de idioma,
      ver abajo) queda excluida vía `filter` — no es contenido indexable.
- [x] `robots.txt` del marketing (`public/robots.txt`): permitir todo, enlaza
      `sitemap-index.xml`. `robots.txt` separado en `apps/console/public/robots.txt`: negar
      todo — y además un `<meta name="robots" content="noindex, nofollow">` fijo en
      `apps/console/app/root.tsx` (cinturón y tirantes: el subdominio de consola no debe
      indexarse nunca, con o sin `robots.txt`).
- [x] Componente `<Seo />` compartido (`src/components/Seo.astro`): title, meta description,
      canonical (autoreferenciado por defecto), hreflang completo + `x-default`, Open Graph,
      Twitter card, JSON-LD por página. Ninguna página escribe su propio `<head>` a mano —
      `Layout.astro` es el único que lo invoca.
- [x] Content Collections: `pages`, `verticals`, `legal` (`src/content.config.ts`), con el
      schema de frontmatter de ADR-0045 (incluye `hreflangGroup` para generar hreflang
      automático vía `src/lib/seo.ts#getHreflangAlternates`). **Gotcha no documentado en
      ADR-0045:** el `glob` loader de Astro genera el id de cada entrada pasando el nombre de
      archivo por `github-slugger`, que borra puntos — `home.en.md` se convertía en `homeen`,
      fusionando slug y locale. Se pasa un `generateId` propio que conserva el nombre de
      archivo tal cual (menos la extensión), para que la convención `[slug].[locale]` de
      ADR-0045 sobreviva como id real de la entrada (`src/lib/entry-id.ts` la parsea de vuelta).
- [x] JSON-LD `Organization` sitewide (`src/lib/json-ld.ts#organizationJsonLd`, emitido siempre
      desde `Layout.astro`) + builders para `SoftwareApplication`/`Product`/`FAQPage` según
      `structuredDataType` del frontmatter de cada página.
- [x] Fuentes self-hosted con `font-display: swap`: `@fontsource-variable/inter` (no Google
      Fonts CDN — mismo Inter que usa console, pero self-hosted aquí como pide ADR-0045).
      `astro:assets` para imágenes: establecido como convención (sin imágenes reales todavía
      en esta fase — llegan con el contenido real).
- [ ] Deploy a Cloudflare Pages, dominio `usenodora.com` apuntando ahí. **Pendiente, fuera de
      esta sesión:** crear el proyecto en el dashboard de Cloudflare y apuntar el DNS del
      dominio — build command `pnpm --filter marketing run build`, output directory
      `apps/marketing/dist`. No hace falta adapter de Astro (sitio 100% estático, sin SSR).
- [ ] Google Search Console: verificar propiedad, enviar sitemap. **Pendiente, fuera de esta
      sesión** (requiere acceso a la cuenta de Google/Search Console del usuario).
- [x] GA4: mecanismo instalado (`src/components/Analytics.astro`), inerte sin
      `PUBLIC_GA4_MEASUREMENT_ID` — mismo patrón que `PUBLIC_CONSOLE_URL`/Firebase en
      `apps/console`. **Pendiente a mano:** crear la propiedad GA4 real y llenar la env var;
      sin eso el snippet simplemente no se emite, nada se rompe.

## Fase 1 — Páginas core (home, producto, precios, legal, contacto — ×3 idiomas desde el día uno)

- [x] Home: reemplazado el placeholder de Fase 0 con copy real, ×3 idiomas.
- [x] Producto/cómo-funciona (`/​{locale}​/product/`) y precios (`/​{locale}​/pricing/`), ×3
      idiomas. Precios usa un componente propio (`PricingPage.astro`, no el `ContentPage.astro`
      genérico de las demás páginas) porque su contenido real son las cifras estructuradas de
      `src/lib/plans.ts` — **copiadas de los datos reales de `nodorapp/api`**
      (`internal/migrations/00011_business_plan_and_pricing.sql`), no inventadas: Free $0 (1
      proyecto, 3 usuarios, 1GB, 50 fotos), Pro $19/mes o $190/año (10 usuarios, 50GB, 2000
      fotos), Business $79/mes o $790/año (usuarios/proyectos/fotos ilimitados, 250GB). JSON-LD
      `Product` con `offers` reales (precio + moneda) por plan pago.
- [x] Contacto (`/​{locale}​/contact/`), ×3 idiomas — enlace `mailto:` directo, sin formulario:
      no hay backend que reciba un POST en un sitio 100% estático sin SSR (decisión de
      ADR-0045), así que un formulario "funcional" habría sido falso.
- [x] Privacy policy, terms of service (colección `legal`, bajo `/​{locale}​/legal/...`), ×3
      idiomas. **Decisión tomada con el usuario:** se escribieron como borrador con contenido
      real (qué se recopila, qué proveedores lo procesan — Firebase, Stripe, Resend,
      DigitalOcean, GA4 —, y el mecanismo exacto de retención/eliminación de ADR-0042), pero con
      un aviso de "borrador, no vigente" al inicio y marcadores **[PENDIENTE]** explícitos donde
      hace falta una decisión legal/de negocio real que esta sesión no puede inventar: la
      entidad legal que opera Nodora y su jurisdicción, la política de reembolsos, la cláusula
      de ley aplicable, y el lenguaje de limitación de responsabilidad. Correo de contacto usado:
      `support@usenodora.com` (decisión del usuario, placeholder hasta que exista el buzón real).
- [ ] Verificar con Lighthouse/PageSpeed Insights que cada página core cumple el baseline de
      performance. **Pendiente, fuera de esta sesión** — no hay navegador conectado para correr
      una auditoría real; el build en sí es un sitio 100% estático sin JS de bloqueo más allá
      del selector de idioma de la raíz, así que se espera que pase, pero no está verificado con
      la herramienta real.

**Nota sobre `FAQPage` JSON-LD:** ADR-0045 pide usarlo "donde exista una sección de FAQ" —
precios sí tiene una ("Billing FAQ"), pero se dejó como prosa normal en vez de también emitir
`FAQPage` JSON-LD para no mantener dos copias del mismo contenido (el texto visible y el que
iría en el JSON-LD) que puedan desincronizarse. Fase 2 (verticales) es donde ADR-0045 ya esperaba
este structured data de todos modos — ahí se diseña bien desde el frontmatter, no se improvisa
aquí para una sola página.

## Fase 2 — Verticales (construcción, minería, caminos — ×3 idiomas)

- [x] Landing de construcción, minería y caminos (colección `verticals`), ×3 idiomas cada una.
      **Slug localizado por idioma, no solo el `hreflangGroup`:** cada traducción tiene su
      propia URL con la palabra clave real del idioma —
      `/en/construction/` ↔ `/es/construccion/` ↔ `/pt/construcao/`,
      `/en/mining/` ↔ `/es/mineria/` ↔ `/pt/mineracao/`,
      `/en/roads/` ↔ `/es/caminos/` ↔ `/pt/rodovias/` — vinculadas entre sí por
      `hreflangGroup` (`construction`/`mining`/`roads`), no por compartir slug. `src/lib/seo.ts`
      ya soportaba esto sin cambios: el hreflang se arma desde el grupo, no desde el nombre de
      archivo. Enlazadas desde home (antes quedaban huérfanas, sin ningún enlace interno
      apuntando a ellas — malo para SEO) con una sección "Built for your industry" por idioma.
- [x] `FAQPage` JSON-LD en cada vertical, con una sección de FAQ real (3-4 preguntas por
      vertical, sobre checklist propio, funcionamiento sin señal, colaboración multi-organización
      y precio). **Diseño resuelto como estaba pendiente desde la Fase 1:** el schema de
      `content.config.ts` gana un campo `faq` (`{question, answer}[]`), y
      `ContentPage.astro` lo usa como única fuente tanto para la sección visible (nueva, antes
      no existía render de FAQ) como para `faqPageJsonLd()` — ya no hay dos copias del mismo
      contenido que puedan desincronizarse, el problema que la nota de la Fase 1 dejó señalado.
- [x] Tres verticales más — energía, infraestructura, agua y saneamiento — de las 10
      categorías reales de proyecto (`project_type` en la base de datos). **Elegidas, no
      las 10:** se descartó "Other" (no es un target de marketing, sin audiencia ni keyword
      propios) e "Installations" (demasiado vago, se solaparía con Industrial/Residential sin
      contenido realmente distinto); de las 7 restantes, estas tres tienen un ángulo de dolor
      claramente diferente de construcción/minería/caminos y entre sí (activos dispersos +
      comisionamiento en energía; hitos de pago + múltiples partes interesadas en
      infraestructura pública; cumplimiento regulatorio + red distribuida en agua/saneamiento)
      — el resto (Industrial, Residential) se dejó fuera por ahora para no forzar contenido
      delgado o casi-duplicado solo por completar la lista. Mismo patrón que la Fase 2: slug
      localizado por idioma, `FAQPage` JSON-LD desde el mismo `faq` del frontmatter, enlazadas
      desde las 3 home. 37 páginas en total ahora, 100/100/100/100 en Lighthouse y 0 problemas
      de JSON-LD en las 9 páginas nuevas.

## Fase 3 — Verificación

- [x] Auditoría completa de Lighthouse (performance, accesibilidad, best practices, SEO) en
      las 27 páginas finales (9 páginas × 3 idiomas), contra el build de producción
      (`astro build` + `astro preview`, no el dev server — el dev server mide overhead de
      HMR/módulos sin bundlear que no existe en producción). Corrido localmente con
      `npx lighthouse` contra Chrome headless (sí hay Chrome instalado en esta máquina, a
      diferencia de lo que decía la nota de la Fase 1). **Resultado final: 100/100/100/100 en
      las 27 páginas.** Dos problemas reales encontrados y corregidos en el camino:
      - *Pricing, accesibilidad 92 en los 3 idiomas:* el badge "Most popular" usaba
        `bg-primary/15 text-primary` (contraste 4.17, por debajo del mínimo 4.5:1) — pasó a
        `bg-primary text-primary-fg` (sólido, mismo patrón que los botones de CTA, que ya
        pasaban). También un salto de heading h1→h3 en el FAQ de precios (sin h2 de por medio)
        — `### Billing FAQ` pasó a `## Billing FAQ` en los 3 idiomas.
      - *Legal/terms, performance 94–96 (la página con más texto):* CLS de 0.153 por el salto
        de fuente fallback → Inter Variable al cargar (`font-display: swap`, decisión explícita
        del ADR-0045 — no se tocó esa decisión). Mitigado precargando los dos únicos subsets
        que de verdad se usan (`latin` y `latin-ext`, los 3 idiomas son de alfabeto latino) con
        `<link rel="preload">` en `Layout.astro`, importando los archivos reales vía Vite
        (`@fontsource-variable/inter/files/...woff2`) para que la URL llegue con su hash
        correcto en vez de hardcodearla.
- [x] Validar structured data — no con el Rich Results Test de Google (que requiere URL
      pública o pegar HTML en su UI, y el sitio todavía no está desplegado), sino con un
      script propio que recorre las 28 páginas del build, extrae cada `<script
      type="application/ld+json">`, verifica que el JSON parsea y que cada tipo cumple los
      campos requeridos por schema.org (`Organization`: name+url; `Product`: name +
      offers[].price/priceCurrency; `FAQPage`: mainEntity no vacío, cada `Question` con `name`
      y `acceptedAnswer.text`). **46 bloques revisados, 0 problemas.** Pendiente igual una
      pasada real por el Rich Results Test una vez haya una URL pública — la validación de
      campos no sustituye completamente la herramienta oficial, solo cubre lo que es
      verificable sin ella.
- [ ] Confirmar en Search Console que el sitemap se indexó sin errores, y que
      `app.usenodora.com` no aparece indexado. **Pendiente, fuera de esta sesión** — requiere
      el sitio ya desplegado en `usenodora.com` (Cloudflare Pages + DNS, todavía no
      aprovisionado) y una property real de Search Console.

## Diferido (fuera de este bootstrap)

- Blog/contenido editorial (decisión explícita de dejarlo para después)
- Variantes regionales de español (`es-MX`/`es-CO`/`es-DO`)
- CMS headless (mientras el volumen de contenido sea el de hoy, markdown en el repo basta)
