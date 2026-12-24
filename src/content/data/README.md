# Portfolio configuration

This directory is the single editable data boundary for a portfolio fork. Vite
validates `site.json` at build time. The application validates the other four
files when their modules load. Run `npm run check` before deployment to exercise
all five files. A standalone production build only checks the site metadata
against its schema.

| File             | Configure                                                                    |
| ---------------- | ---------------------------------------------------------------------------- |
| `profile.json`   | Identity, social links, biography, navigation, certifications, and UI labels |
| `projects.json`  | Project cards, technology lists, and project links                           |
| `skills.json`    | Skill groups, icon keys, notes, and optional brand colours                   |
| `education.json` | Institutions, qualifications, achievements, and optional logos               |
| `site.json`      | Canonical URL, search metadata, social preview metadata, and structured data |

Keep the existing object shapes and edit values only. Unknown keys, blank required
text, invalid URLs, duplicate navigation targets, and unsupported icon keys fail
the local quality pipeline with the relevant file and field path.

Routine content edits need no matching test snapshots or hardcoded values.
When changing how content is validated or displayed, use fixtures to exercise
the behavior, including optional fields and invalid input. See
[Writing tests](../../../README.md#writing-tests).

After editing configuration, run:

```bash
npm run check
```

Brand assets are the only customization inputs outside this directory. They live
under `public/` because browsers and social platforms require stable public URLs;
see the root README for the favicon, profile photo, and social-cover workflow.
