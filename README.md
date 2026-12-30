# Open-Source Portfolio (GitHub Pages)

[![ci](https://github.com/Cynwell-Liao/Cynwell-Liao.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/Cynwell-Liao/Cynwell-Liao.github.io/actions/workflows/ci.yml)
[![cd](https://github.com/Cynwell-Liao/Cynwell-Liao.github.io/actions/workflows/cd.yml/badge.svg)](https://github.com/Cynwell-Liao/Cynwell-Liao.github.io/actions/workflows/cd.yml)
[![release](https://img.shields.io/github/v/release/Cynwell-Liao/Cynwell-Liao.github.io?sort=semver)](https://github.com/Cynwell-Liao/Cynwell-Liao.github.io/releases)
[![license](https://img.shields.io/github/license/Cynwell-Liao/Cynwell-Liao.github.io)](LICENSE)

Modern personal portfolio built with React 19, Vite, TypeScript, Tailwind CSS, and Framer Motion.
This is a static frontend app with no backend/API routes.

This project is open source under MIT and is also used as a personal portfolio.
Forks and small improvements are welcome.

## Tech Stack

- React 19
- Vite 8
- TypeScript 6
- Tailwind CSS 4
- Framer Motion 15
- GitHub Actions (CI/CD)
- GitHub Pages

## Fork and Run

Use Node.js 26 LTS (`>=26.15.1 <27`). Local development, CI and deployment
use `.nvmrc` for Node.js and the `packageManager` field in `package.json` for npm.
The bundled npm 11.21.3 also works. To match CI, run
`npm install --global npm@12.2.3` after selecting Node 26.

On Windows, use the official [Node.js 26.15.1 installer](https://nodejs.org/en/blog/release/v26.15.1)
and restart your terminal. With nvm on macOS or Linux, run `nvm install`
from the repository root to install and select the pinned version.

In Windows PowerShell, use `npm.cmd` when forwarding flags to a script
(for example, `npm.cmd run test:e2e -- --list`) so the script receives the flags.

1. Fork this repository on GitHub.
2. Clone your fork locally.

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm ci
npm run dev
```

3. Open `http://localhost:5173`.

If Windows PowerShell blocks `npm.ps1`, use `npm.cmd` and `npx.cmd` in place of
`npm` and `npx` in these commands (for example, `npm.cmd ci` and
`npm.cmd run dev`). These launchers work without changing PowerShell's execution
policy.

## Customize for Your Portfolio

All editable portfolio and SEO data is centralized in `src/content/data/`. Start
with its [configuration map](src/content/data/README.md), then follow the details
below. Vite validates site metadata during the build. The app validates the other
four JSON files when their modules load. Run `npm run check` to exercise both
validation paths before deployment.

### Step 1 — Personal Information _(required)_

Edit `src/content/data/profile.json`:

- **`name` / `brandName` / `title`** — displayed identity and branding.
- **`githubUsername` / `githubUrl` / `repositoryUrl` / `linkedinUrl`** — social
  profiles and repository links used across the portfolio.
- **`about`** — biography paragraphs.
- **`hero`** — the awards and certifications heading (`certificationsHeading`).
- **`certifications`** — credential URLs, badge image URLs, and alt text. Optional
  `imageWidth` and `imageHeight` describe the source image's intrinsic dimensions;
  CSS keeps displayed badges at 100 × 100 pixels.
- **`navLinks`** — top navigation links.
- **`labels`** — section headings and descriptions, plus the live and source link labels for projects.

The hero status uses the deployed package version; social cover text is edited
separately in its SVG template. Unknown fields are rejected so configuration
mistakes cannot silently produce unused settings.

### Step 2 — Projects _(required)_

Edit `src/content/data/projects.json` — title, summary, highlights, stack, links.

### Step 3 — Skills & Education _(required)_

Edit `src/content/data/skills.json` — tech stack categories. Skill icons reference
keys declared in `src/shared/lib/icons/iconKeys.ts` and mapped to components in
`src/shared/lib/icons/iconRegistry.ts`.

Edit `src/content/data/education.json` — academic background and achievements.
Education entries use an optional HTTPS `logoUrl` for the institution's logo; the
logo is omitted when no URL is provided or the image fails to load.

### Step 4 — SEO Metadata _(required)_

Edit `src/content/data/site.json` — name, title, site URL, description, keywords,
social image (`ogImage`), job title, company (`worksFor`), profile links (`sameAs`),
and Google verification. These values are injected into `index.html` at build
time for metadata and JSON-LD structured data. The build also generates
`dist/sitemap.xml` and `dist/robots.txt` from the canonical site URL. There are no
separate sitemap or robots source files to edit.

Existing forks that still contain root-level `site-meta.json` remain compatible,
but the centralized `src/content/data/site.json` takes precedence when both exist.

### Step 5 — Branding _(optional)_

- Replace `public/favicon.ico`.
- **Social Cover (OG Image):** Generate a social cover from the SVG template.
  1. Add your own profile picture to `public/assets/profile-photo.png`.
  2. Open `public/assets/og-cover.svg` in an editor and update the text elements (Name, Role, GitHub URL) to match your profile.
  3. Run `npm run update:og-avatar` — this crops `profile-photo.png` into a circle
     and embeds it in the SVG template. Use `-- --help` to see temporary input and
     output path options.
  4. Install Chromium once with `npx playwright install chromium`.
  5. Run `npm run build:og-cover` — this uses headless Chromium and the local
     Fontsource packages to render `public/assets/og-cover.png` without a network
     font dependency. Use `-- --help` for custom input/output paths.

### Adding New Skill Icons

1. Add the content key to `src/shared/lib/icons/iconKeys.ts`.
2. Import and map the matching component in `src/shared/lib/icons/iconRegistry.ts`.
3. Use the key in `skills.json` (`"icon": "react"`).

## Deploy Your Fork to GitHub Pages

The deployment workflow is already included in `.github/workflows/cd.yml`.

Use one of these modes:

- User site repository (`<username>.github.io`): keep `base: '/'` in `vite.config.ts`.
- Project site repository (`<repo-name>`): set Vite `base` in `vite.config.ts` to
  `'/<repo-name>/'` and `src/content/data/site.json` `siteUrl` to
  `'https://<username>.github.io/<repo-name>/'`. Set `ogImage` to
  `'assets/og-cover.png'` (relative to the site URL),
  `'/<repo-name>/assets/og-cover.png'`, or the complete HTTPS image URL. A path
  starting with `/assets/` resolves at the domain root and omits the repository
  path.

Then:

1. In GitHub: `Settings` -> `Pages` -> `Build and deployment` -> `Source: GitHub Actions`.
2. Follow the release procedure below. Successful CI on the release commit triggers
   deployment. Workflow dispatch can redeploy an existing release.

Every commit landing on `main` must be a release: matching package version,
`release: vX.Y.Z` commit, `vX.Y.Z` tag, and GitHub Release. Validate before bumping;
choose `patch` for fixes and refactoring, `minor` for compatible features, or `major`
for breaking changes. Run the following from `main`, substituting the selected bump
and the resulting version:

```bash
npm run check
npm version <patch|minor|major> --no-git-tag-version
git add .
git commit -m "release: vX.Y.Z"
git tag vX.Y.Z
git push origin main
git push origin vX.Y.Z
gh release create vX.Y.Z --generate-notes
```

## Writing tests

Start with the failure a user or developer would notice. Name the test after
the expected behavior. For a regression, reproduce the failure before fixing it.
An internal refactor that preserves the behavior should leave the test passing.

| What needs protection?                                       | Where to test it                                     | Example                                                                 |
| ------------------------------------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| Parsing, transformations, limits, and error handling         | Vitest beside the module or in `config/` for tooling | Two valid chunks together exceed the gzip budget.                       |
| Accessible names, keyboard input, focus, and component state | Vitest with React Testing Library                    | Escape cancels a terminal search and restores the draft.                |
| Layout, computed styles, animation, and browser navigation   | Playwright in `e2e/*.spec.ts`                        | The header narrows on scroll and returns to its original width at home. |

- **Choose representative cases.** Cover the normal path, meaningful boundaries,
  and realistic failures. Extend an existing test when it already exercises the
  behavior. Keep unrelated scenarios independent so one failure cannot hide another.
- **Control the inputs.** Use small fixtures for valid and invalid content.
  For example, supply a project with a URL to test its optional link. Routine
  portfolio edits should not require updating expected names, counts, or colors.
  The loaders already validate production JSON. See
  [project loader tests](src/content/loaders/loadProjects.test.ts).
- **Exercise the interface.** Prefer role and accessible name queries. Use
  `userEvent.setup()` and await interactions. Reserve `fireEvent` for specific
  events such as image errors or composition. Assert CSS classes, DOM structure,
  or mock calls only when they form part of an explicit integration contract.
- **Make failures reproducible.** Give each test its own state and deterministic
  inputs. Restore timers, mocks, event listeners, and browser state even if an
  assertion fails. When iterating over elements, first establish that the
  expected elements exist so an empty collection cannot pass silently.
- **Wait for observable outcomes.** Import `test` and `expect` from
  [the browser fixtures](e2e/fixtures.ts) for network isolation and error reporting.
  Use retrying assertions such as `await expect(input).toBeFocused()`. For time-based
  behavior, control the clock before the code schedules work. Avoid fixed sleeps.
  Keep real rendering checks in the browser.

Before adding a test, identify a plausible defect that would make it fail.
Coverage thresholds help locate gaps. Adding assertions solely to raise a
percentage makes the suite harder to maintain.

Further reading includes [Vitest on test design](https://vitest.dev/guide/learn/testing-in-practice),
[Testing Library's principles](https://testing-library.com/docs/guiding-principles/),
[user-event](https://testing-library.com/docs/user-event/intro/),
[Playwright best practices](https://playwright.dev/docs/best-practices), and
[Microsoft's unit testing guidance](https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices).

## Quality Commands

`npm run check` is the required local check before a release. It runs formatting
validation, ESLint, strict type checking, Vitest with coverage, the production
build with its JavaScript budget, and Playwright on desktop and mobile Chromium.
CI also runs WebKit. Use `npm run check:all` for both browser engines locally.

Both browser suites default to one Playwright worker locally and in CI. Running
multiple browsers at once can cause missed animation frames and interaction
timeouts on busy machines. For a faster focused run, pass a test file or a
`--grep` filter to the browser command.

The build manifest determines all initial JavaScript, including recursive static
imports and excluding deferred features. Budgets are 500 kB raw / 170 kB gzip per
file and 600 kB raw / 200 kB gzip combined. Browser tests are included in strict
TypeScript checking through `tsconfig.e2e.json`.

```bash
# Install the browser once before running end-to-end checks
npx playwright install chromium
npm run check

# Include the WebKit suite locally
npx playwright install webkit
npm run check:all

# Individual stages for focused development
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build
npm run test:e2e

# Investigate order dependence. Reuse the seed to reproduce the order.
npm test -- --sequence.shuffle --sequence.seed=142
```

To focus on Safari compatibility, run the browser tests in desktop and mobile
WebKit after building the site.

```bash
npx playwright install webkit
npm run build
npm run test:e2e:webkit

# Focus on rendering, responsive layout, and accessibility
npm run test:e2e:webkit -- e2e/rendering.spec.ts e2e/layout.spec.ts e2e/accessibility.spec.ts

# Select one viewport or inspect a visible browser
npm run test:e2e:webkit -- --project=desktop-webkit
npm run test:e2e:webkit -- --project=mobile-webkit --headed
```

The WebKit report is written to `playwright-report/webkit`. Playwright uses a
patched WebKit build, rather than the installed Safari browser. Run it on macOS
for the closest Safari coverage, and verify rendering on actual Safari and iOS
devices when investigating platform-specific glitches. See
[Playwright's WebKit documentation](https://playwright.dev/docs/browsers#webkit).

The WebKit configuration excludes tests tagged `@chromium-only`, currently
forced-colours and reduced-transparency emulation. Shared
behavior and rendering assertions run unchanged in both engines. Safari's native
link Tab order still follows the operating system's Full Keyboard Access setting;
WebKit tests normalize that unavailable preference while continuing to verify each
focused interaction state.

## Architecture Overview

`src` is organized by app shell, feature modules, shared utilities, and content:

- `src/app`: app entry and composition
- `src/features`: feature modules (`about`, `dock`, `education`, `footer`, `hero`, `navbar`, `projects`, `tech-stack`, `terminal`)
- `src/shared`: shared UI and reusable logic
- `src/content`: static content and validated loaders

The enforced dependency direction is `app -> features -> shared` and
`app -> content -> shared`. Outside consumers import each feature and the content
module through its public `index.ts` API. See
[Architecture](docs/architecture.md) for the rationale, module rules, data flow,
tooling boundaries, and deliberate non-goals.

Import aliases:

- `@app` and `@app/*`
- `@features/*`
- `@shared/*`
- `@content` for consumers and `@content/*` inside the content module

## Open Source Governance

- License: [MIT](LICENSE)
- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md)
- Code of Conduct: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- Security: [SECURITY.md](SECURITY.md)
- Community discussion and reporting: [GitHub Discussions](https://github.com/Cynwell-Liao/Cynwell-Liao.github.io/discussions)

## Recommended GitHub Repository Settings

- Enable `Issues`.
- Enable `Discussions`.
- Require the `quality` and `e2e-smoke` checks. Repository rules must permit the
  maintainer release procedure above; do not disable protection to complete a release.
