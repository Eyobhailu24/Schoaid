# Repository engineering guide

## Stack and project boundaries

- Use three standalone TypeScript projects in `website/`, `backend/`, and `mobile/`. Each owns its dependencies, lockfile, configuration, build, and deployment. Use the existing package manager for each project. Do not add a root workspace, shared packages, local package links, or imports between projects.
- Website uses Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, next-intl, and TanStack Query for interactive client data.
- Mobile uses Expo, React Native, Expo Router, TypeScript, and TanStack Query. Use platform-native components and accessibility APIs.
- Backend uses Hono on Node.js, Zod, OpenAPI, Drizzle ORM and Drizzle Kit, and PostgreSQL on Neon. Better Auth owns authentication and sessions. Use its Stripe plugin for Stripe subscriptions and a backend adapter for Telebirr.
- Keep AWS S3 and Cloudflare R2 behind one S3-compatible storage adapter. Parse `AWS_MODE` explicitly to select the provider for new writes. Read existing objects from their recorded provider. Keep provider keys and private configuration on the backend.
- Enable strict TypeScript in all projects. Reuse the approved stack before adding a library. Keep lockfiles checked in and existing tooling consistent. Get approval before replacing an agreed framework or adding a parallel framework for the same job.
- The Hono HTTP API is the integration boundary. The backend owns business rules and API validation schemas. Publish versioned OpenAPI for product endpoints. Each frontend owns its API client and may generate types into its own project. Keep deployment secrets out of version control and put blank secret placeholders in `.env.example`.

## Folder layout

Use this layout when scaffolding. Create a folder when it has a real responsibility. Keep framework-mandated names and colocate feature-specific files.

```text
website/
  src/
    app/[locale]/          # Next.js routes, layouts, and loading/error boundaries
    components/ui/         # shadcn/ui primitives used across features
    features/
      <feature>/
        components/
        hooks/
        api.ts
    lib/api/               # HTTP client and generated API types, if used
    lib/query/             # QueryClient and app-wide query conventions
    i18n/                  # Locale configuration and UI messages
    styles/                # Global CSS and design tokens

backend/
  src/
    app.ts                 # Compose Hono routes and middleware
    index.ts               # Node.js API entry point
    config/                # Parse and validate server environment
    db/
      client.ts            # Database connection and pooling
      schema/              # Drizzle table models and relations
    routes/                # Mount versioned API routers
    middleware/            # Auth, authorization, errors, request IDs
    modules/
      <feature>/
        routes.ts          # HTTP methods, paths, validation, permission checks
        controller.ts      # Translate HTTP requests into service calls
        service.ts         # Business rules and transaction boundaries
        repository.ts      # Database queries
        schemas.ts         # Request and response validation
    integrations/          # External provider adapters
    jobs/                  # Worker entry point and job handlers
  drizzle/                 # Ordered database migrations

mobile/
  src/
    app/                   # Expo Router screens and layouts
    components/ui/         # Reusable native controls
    features/
      <feature>/
        components/
        hooks/
        api.ts
    lib/api/               # Mobile HTTP client, auth transport, API types
    lib/query/             # QueryClient and network/app lifecycle integration
    theme/                 # Color, type, and spacing tokens
    i18n/                  # Locale configuration and UI messages
```

- Name folders and ordinary source files in lowercase kebab-case. Use PascalCase for React component exports, camelCase for functions and variables, and `use` for React hooks. Name files for their responsibility. Avoid catch-all folders and duplicate top-level layers.
- Keep route files thin. Put domain logic in services, use repositories for feature queries, and keep cross-cutting request behavior in middleware. Add a separate controller or repository when it has logic worth isolating. Let simple routes call a service directly. Define database models once in `db/schema/`.
- Keep API adapters out of view components. Use feature hooks for reusable query and mutation behavior. Keep local UI state in React and use TanStack Query for remotely owned state.

## Data fetching and responsive interfaces

- Use Server Components for initial page data, especially public pages. Add Client Components at the nearest interactive boundary. Use TanStack Query for live client data, user-driven filters, mutations, and background refreshes. If a server already fetched data for a client query, hydrate that query when needed to avoid a duplicate request.
- Use stable query keys that include parameters affecting the response, such as locale or filters. Scope private cache entries to the signed-in account and clear them on sign-out or account switch. Set freshness and retry behavior based on the data. Invalidate affected queries after mutations. Wire mobile focus and connectivity to app state and network status.
- Parallelize independent requests and pass cancellation signals to the HTTP client. Paginate large results on the server. Debounce remote search and virtualize long mobile lists. Fetch only fields the screen needs.
- Keep public pages light. Use optimized images with explicit dimensions, prioritize the main image when it affects loading, and defer optional media and heavy interactive features. Keep public caching explicit and scoped by locale. Keep private account and staff data out of shared caches.
- Use indexes that match real filters and sorts, bounded queries, and connection pooling. Avoid N+1 queries. Move slow provider calls, scheduled work, and CPU-heavy processing into background jobs. Make retried jobs and payment events idempotent.
- Verify performance on the affected screen or endpoint when the change can materially affect it. Use a representative mobile viewport or device for web/mobile changes and a realistic dataset for query changes. Record the before and after when making a performance claim.

## International and UI conventions

- Keep interface strings in locale files. Use locale-aware formatting for dates, numbers, and currency. Use UTC for exact timestamps plus the source timezone where relevant, preserve date-only values as dates, and store money as integer minor units with an ISO currency code. Use ISO country codes and IANA time zones.
- Use design tokens for color, typography, and spacing. Check contrast, focus, touch targets, and text wrapping with both Latin and Ethiopic scripts. Use clear labels, short instructions, and actionable errors. Avoid filler and repeated headings.


## Interface implementation

- Build website controls with the shadcn/ui components in `website/src/components/ui/`. Use Input, Textarea, FormSelect or Select, Checkbox, Label, Button, Card, Tabs, Sheet, and Tooltip as appropriate. Keep raw control markup inside the UI primitives. Preserve semantic headings, links, navigation, and form elements.
- Use the shared semantic CSS variables for every surface, foreground, control, and state. Support both light mode and blue-black dark mode. Cards have transparent borders and a distinct, mostly opaque surface with a subtle shadow.
- Strict UI consistency: every website control must use the themed shadcn/ui primitives in `components/ui/`. Dropdown triggers, portaled menus, items, hover, keyboard highlight, selected, checked, disabled, invalid, and focus states must use Schoaid's semantic tokens in both themes. Use sky-blue `accent`/`accent-foreground` for interactive highlights, `primary` for actions and focus, and `popover`/`popover-foreground` for menus. Do not introduce stock grey, system `Canvas` colors, unrelated hard-coded colors, or page-specific overrides that break these states. Preserve semantic destructive states.
- Use Radix-based shadcn Select or the form-aware `FormSelect` wrapper for website dropdowns, including public filters and admin forms. Native select and datalist popup colors are controlled by the operating system and must not be used for themed dropdowns. Preserve form names, empty values, required validation, reset behavior, labels, keyboard navigation, and disabled options when changing controls. Apply theme fixes to the shared primitive so all consumers stay consistent.
- Use full-width responsive page layouts. Keep readable copy widths within sections. Avoid a fixed, centered application canvas.
- Keep motion lightweight using CSS transforms and opacity. Respect reduced motion. Use the existing theme provider and persist the chosen theme.

## Agent workflow and verification

- Read relevant files and implement the requested change directly. Keep checks proportional to the change.
- Do not run a full browser suite, payment exercise, mobile export, or production build at the end of every prompt. Do not automatically add new tests.
- For routine copy, styling, or documentation changes, inspect the changed files. Run a targeted typecheck only when component APIs, types, imports, or dependencies have changed.
- Run the relevant focused check when changing database integrity, authentication, authorization, billing, or other high-impact behavior. Run broader checks when explicitly requested, required for a release, or needed to resolve a demonstrated failure.
- Report the actual changes and material gaps briefly. Avoid a prolonged verification stage for small edits.
