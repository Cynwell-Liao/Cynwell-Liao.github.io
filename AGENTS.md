# AGENTS.md

> AI coding agent instructions for the **Cynwell-Liao.github.io** portfolio.

This is a static, single-page React application with no backend or API routes.
It is deployed to GitHub Pages. Do not introduce server-side logic, API routes, or SSR.

## Tech Stack

- React 19 · Vite 8 · TypeScript ~6.0 (strict) · Tailwind CSS 4 · Framer Motion 15
- Runtime content validation with Zod
- CI/CD via GitHub Actions
- Node.js 26 LTS (`>=26.15.1 <27`) with npm 12.x or bundled npm `^11.21.3`
- CI and CD use `.nvmrc` (26.15.1) and `package.json` → `packageManager` (npm 12.2.3)

## Setup & Commands

```bash
npm ci                       # Install locked dependencies
npm run dev                  # Dev server → http://localhost:5173
npm run build                # TypeScript compile + Vite build + bundle budget
npm run lint                 # Formatting check + ESLint (zero warnings)
npm run typecheck            # Strict type-check, including browser tests
npm run test                 # Vitest unit tests
npm run test:coverage        # Vitest with coverage (75% thresholds)
npm run test:e2e             # Playwright e2e (requires build first)
npm run check                # Full pipeline: lint → typecheck → coverage → build → e2e
npm run format               # Prettier auto-format
```

Install Chromium once with `npx playwright install chromium` before browser tests
or social cover rendering. Always run `npm run check` before pushing. This mirrors
the required Chromium checks. CI also runs WebKit. Install it with
`npx playwright install webkit` and use `npm run check:all` for both engines.

## Architecture & Module Boundaries

Source code is organized into four layers with strict, ESLint-enforced import directions:

```
app  →  features  →  shared
 ↓
content  →  shared
```

**Import rules (enforced by `import-x/no-restricted-paths` in `eslint.config.js`):**

- `shared` must NOT import from `app`, `features`, or `content`.
- `features` must NOT import from `app` or `content`.
- `content` must NOT import from `app` or `features`.
- Only `app` may compose across all layers.

**Layer structure:**

| Layer      | Path                   | Purpose                                                                                                          |
| ---------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `app`      | `src/app/`             | Entry point, top-level composition (`App.tsx`, `main.tsx`)                                                       |
| `features` | `src/features/<name>/` | Feature modules (`about`, `dock`, `education`, `footer`, `hero`, `navbar`, `projects`, `tech-stack`, `terminal`) |
| `content`  | `src/content/`         | Unified static content module with pure JSON data, schemas, and loaders                                          |
| `shared`   | `src/shared/`          | Reusable UI components (`ui/`), utilities (`lib/`), types (`types/`)                                             |

**Feature module convention:**

- Each feature has `index.ts` (public API), `ui/` (components), `model/` (types, logic).
- Import other features only via `@features/<name>`. A feature may import its own
  internals. Resolved-path lint rules also prevent relative imports into other modules.

**Content module convention:**

- Content data is strictly JSON in `src/content/data/`.
- Loaders and schemas are internal to the module (`loaders/`, `schemas/`).
- External consumers import content only via the `@content` barrel; content may
  import its own internal directories.

**Import aliases** (shared by Vite/Vitest in `config/sharedViteConfig.ts`, and configured
for TypeScript in `tsconfig.app.json`):

- `@app/*`, `@features/*`, `@shared/*`, `@content/*`

## Data & Content Mapping

All personal data is centralized in the following static content JSON files:

| File                                                            | Purpose                                                        | Format |
| --------------------------------------------------------------- | -------------------------------------------------------------- | ------ |
| `src/content/data/profile.json`                                 | Identity, about, hero config, certifications, section labels   | JSON   |
| `src/content/data/projects.json`                                | Project cards                                                  | JSON   |
| `src/content/data/skills.json`                                  | Tech stack categories and items                                | JSON   |
| `src/content/data/education.json`                               | Education history and achievements                             | JSON   |
| `src/content/data/site.json`                                    | SEO metadata (injected into `index.html` at build time)        | JSON   |
| `public/favicon.ico`, `public/assets/og-cover.png`              | Branding assets                                                | Images |
| `public/assets/og-cover.svg`, `public/assets/profile-photo.png` | OG image generation source templates (avatar and vector cover) | Assets |

**Icon registry:** Skills reference icons by string keys (e.g., `"java"`, `"python"`).
To add an icon, add its content key to `src/shared/lib/icons/iconKeys.ts`, then import
and map the component in `src/shared/lib/icons/iconRegistry.ts`. Content validation
uses the keys without loading the component registry.

**Education logos:** Education entries use an optional HTTPS `logoUrl` for the
institution's logo. The logo is omitted when its URL is absent or the image fails
to load.

**SEO injection:** `index.html` uses `__PLACEHOLDER__` tokens replaced at build time by a Vite
`transformIndexHtml` plugin reading from `src/content/data/site.json`. Do not hardcode personal data in `index.html`.
The same plugin generates `dist/sitemap.xml` and `dist/robots.txt` from the canonical
site URL; do not add separate crawler metadata source files.

## Code Style & Conventions

Formatting is enforced by Prettier (`.prettierrc.json`) and ESLint (`eslint.config.js`).
Husky pre-commit hook runs lint-staged automatically. Do not bypass it.

Key conventions that cannot be inferred from tool configs alone:

- Use `import type { ... }` for type-only imports (enforced by ESLint `consistent-type-imports`).
- Keep `isolatedModules`, `exactOptionalPropertyTypes`, and
  `noUncheckedIndexedAccess` enabled in every TypeScript execution environment.
- Keep implicit returns, implicit overrides, index-signature property access,
  unreachable code, and unused labels checked by TypeScript.
- Functional React components only. No class components.
- Export public API through barrel `index.ts` files with named exports.
- Use Zod schemas for all runtime content validation.
- Use `clsx` + `tailwind-merge` through the `cn` helper for conditional/merged Tailwind class names.
- Use Framer Motion for interactive, state-driven animation. CSS transitions and
  keyframes may handle simple feedback and decorative effects. Respect
  reduced-motion preferences in both cases. Framer Motion is globally mocked in
  unit tests (see `src/test/setup.ts`).
- Keep feature-specific CSS beside its components. Import styles that use Tailwind directives
  through `src/index.css` for shared processing. Import standalone CSS directly from the
  component, as in the Dock and terminal. This keeps lazy feature styles with their chunk.
- Import order: builtin → external → internal → parent → sibling → index → object → type (alphabetized, with blank lines between groups).
- Tailwind design tokens: accent palette (pink, primary brand), secondary palette (cyan). Defined via `@theme` variables in `src/index.css`.
- Fonts: Sora Variable (sans-serif), JetBrains Mono Variable (monospace). Loaded via `@fontsource-variable`.

## Testing

### Unit Tests (Vitest + React Testing Library)

- Co-locate test files as `*.test.{ts,tsx}` alongside source files.
- Coverage thresholds are 75% per file for lines, branches, functions, and statements.
- Framer Motion is globally mocked in `src/test/setup.ts` — do NOT re-mock it in individual tests.
- `matchMedia` and `ResizeObserver` are also globally polyfilled in test setup.
- Strict TypeScript lint rules are relaxed in test files (see ESLint config test overrides).

### End-to-End Tests (Playwright)

- Test files live in `e2e/`. Test suites use `*.spec.ts`; `e2e/fixtures.ts` is the shared fixture utility providing route mocking and console error assertions.
- Tests run against a Vite preview server — `npm run build` must succeed first.
- Use `@desktop` and `@mobile` tags to scope tests by viewport (Chromium + Pixel 7 projects).
- Use `@chromium-only` only for a capability WebKit cannot emulate, not for product regressions.
- Playwright uses `playwright.config.ts` for Chromium and `playwright.webkit.config.ts` for WebKit. Run the latter locally with `npm run test:e2e:webkit` after building.
- Browser tests are strictly type-checked by the referenced `tsconfig.e2e.json` project.

### Adding Tests

Follow [Writing tests](README.md#writing-tests) for examples, official guidance,
and how to choose between module, component, and browser tests.

- Add or update a test when a change introduces or alters durable behavior, a
  validation rule, a transformation, an accessibility/layout contract, or a
  reproduced regression. A test should fail for a meaningful product defect.
- Do not add approval tests for routine copy or personal-content edits. In
  particular, do not duplicate values from `src/content/data/*.json` in loader
  tests. Production content is covered by runtime schema parsing; test content
  rendering and ordering with fixtures at the component or browser boundary
  only when that behavior is an intentional contract.
- For content loaders, use fixtures to test valid parsing, transformations, and
  representative error cases (see `loadProjects.test.ts`).
- Prefer accessible, user-facing queries in React Testing Library and
  Playwright. Assert implementation details such as CSS classes or DOM nesting
  only when they are the explicit integration contract. Verify real layout and
  computed styles in browser tests.
- Keep tests focused and independent. Do not add redundant assertions merely to
  increase coverage.
- Prefer awaited `userEvent` interactions. Use `fireEvent` for specific events
  that need direct dispatch. Check that expected collections exist before
  iterating over them.
- Restore timers, mocks, and shared state even on failure. Prefer deterministic
  fixtures and retrying Playwright assertions. Use a controlled clock for
  delays and avoid fixed sleeps. Investigate flaky failures before retrying.

## Boundaries — Do Not Touch

- **Personal content files:** Do not modify JSON files in `src/content/data/` unless explicitly asked. These contain personal portfolio data.
- **Governance files:** Do not modify `LICENSE`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, or `CONTRIBUTING.md` without explicit approval.
- **CI/CD workflows:** Do not modify `.github/workflows/ci.yml` or `.github/workflows/cd.yml` without explicit approval.
- **No secrets:** Never commit `.env` files, API keys, tokens, or credentials. Use `.env.example` for templates.
- **No weakening quality gates:** Do not disable ESLint rules, lower TypeScript strictness, reduce coverage thresholds, or skip pre-commit hooks.

## Deployment & Release

- **CI** (`ci.yml`): Triggers on push to `main` and all PRs. After `quality` passes, `e2e-smoke` and `e2e-webkit` run in parallel.
- **CD** (`cd.yml`): Triggers after successful CI on `main`. Builds `dist/` and deploys to GitHub Pages.
- **Branch protection:** `main` requires passing `quality` and `e2e-smoke` checks.
- **Base URL:** `'/'` in `vite.config.ts` (user site at `<username>.github.io`).
- **Release-only deploys:** Do not push a normal deploy commit to `main`. Every commit that lands on `main` must be a release commit, must bump `package.json`/`package-lock.json`, must be tagged, and must have a matching GitHub Release.
- **SemVer bump selection:** Choose `patch`, `minor`, or `major` based on the change impact. Use `patch` for fixes, docs/config updates, small refactors, and UI polish; use `minor` for backward-compatible user-facing features; use `major` for breaking behavior, major redesigns, or incompatible public/deployment/release changes. If the user explicitly requests a bump level, follow that request.

### Cutting a Release

Follow these exact commands in order:

1. Validate:

```bash
npm run check
```

2. Bump version (no commit/tag):

```bash
npm version <patch|minor|major> --no-git-tag-version
```

3. Commit:

```bash
git add .
git commit -m "release: v<version>"
```

4. Tag:

```bash
git tag v<version>
```

5. Push:

```bash
git push origin main
git push origin v<version>
```

6. Create GitHub Release:

```bash
gh release create v<version> --generate-notes
```

Conventions:

- Commit message for release: `release: vX.Y.Z`
- Tag format: `vX.Y.Z`
- `package.json` version MUST match the tag.
- Every commit pushed to `main` MUST follow the release commit convention and have a matching tag and GitHub Release.
- Every `main` commit is a release, but the release bump is not always a patch; choose it according to SemVer impact.
- Do not modify CI/CD workflows.
- Do not bypass lint/typecheck/tests.
