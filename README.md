<div align="center">

<img src="public/favicon.svg" width="72" alt="Parallax mark" />

# Parallax

Decision integrity for people teams. Parallax measures the managers who rate people, removes each one's rating habits, and leaves the final call to a person.

Live demo: https://parallax-hr.iamabuhuraira7.workers.dev

[![Live demo](https://img.shields.io/badge/live%20demo-parallax--hr-d7263d?style=flat-square)](https://parallax-hr.iamabuhuraira7.workers.dev)
![React](https://img.shields.io/badge/React-19-1b1d1c?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-1b1d1c?style=flat-square&logo=typescript)
![Vite](https://img.shields.io/badge/Vite-8-1b1d1c?style=flat-square&logo=vite)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-1b1d1c?style=flat-square&logo=cloudflare)
![License](https://img.shields.io/badge/license-MIT-1b1d1c?style=flat-square)

<img src="docs/screenshots/01-landing.jpg" alt="Parallax landing page with the calibration rack" width="100%" />

</div>

## The problem

Appraisals and interviews go wrong in ways a textbook can name. One manager rates everyone generously and another rates everyone harshly. One puts the whole team in the middle, one remembers only last month, and one gives a single overall impression five times. Some favour people who went to their own university. Chapters 7 and 9 of Dessler's *Human Resource Management* call these leniency, strictness, central tendency, recency, halo and affinity (similar-to-me) errors.

Most HR software stores those ratings and moves on. Parallax treats the rater as something to measure. It compares each manager's scores with what peers and a year of logged evidence say about the same people, draws the gap as a fingerprint, and shows where each score lands once that habit is taken out. Nothing changes until a named person signs it.

The project was built for the Human Resource Management course (BS Software Engineering, 7th semester). The brief asked for a working app with a login and at least three user screens that solves a real HRM problem. Parallax has four roles and 26 screens, and it covers recruitment, training, appraisal and retention on top of one shared evidence graph.

## What it does

| Module | HR problem it addresses | Course chapter |
| --- | --- | --- |
| Calibration room | Rater errors distort appraisal results | Ch 9, rater errors |
| Rater fingerprints | Nobody can see a manager's rating habits | Ch 7 and Ch 9 |
| Evidence ledger | Appraisal rests on the last few weeks of memory | Ch 9, critical incident method |
| Blind panel | Unstructured interviews let halo and affinity bias decide | Ch 7, structured interviews and BARS |
| Gap compass | Same training for everyone; evaluation stops at "did you like it?" | Ch 8, ADDIE and training needs analysis |
| Drift radar | Good people leave and HR finds out at the exit interview | Retention |
| Pay equity | Same job, different pay, including between women and men | Ch 1, ethics |
| Org twin | Raise and staffing plans made without seeing side effects | Ch 5, personnel planning |
| Lifecycle | Probation, contract and certification dates get missed; knowledge leaves with people | Brief add-ons |
| Glass box | Decisions live in email; nobody can say who decided or why | Ch 1, ethics |

### The four roles

The HR admin runs the calibration room, reads every rater's fingerprint, watches drift and pay equity, simulates plans in the org twin, and signs or overrides each suggestion.

The manager rates their team with live advisory notes (for example, "your average is 0.8 above what the evidence supports"), logs critical incidents, scores blind interviews one question at a time, and sees their own fingerprint with coaching tips.

The employee opens a data passport showing everything HR sees about them: raw and calibrated rating with reasons, the drift factors about them, their position in their own pay band, and switches to opt out of analytics. They can add context to any incident, see skill gaps and internal openings, and send a monthly pulse.

The candidate sees a transparent stage timeline, books an interview slot, reads what will be assessed and how bias is controlled, and controls their own data.

## Screenshots

| | |
| --- | --- |
| <img src="docs/screenshots/11-hr-calibration.jpg" alt="Calibration room" /> Calibration room: cards slide from the rater's score to the calibrated score | <img src="docs/screenshots/12-hr-raters.jpg" alt="Rater fingerprints" /> Rater fingerprints: each bias type, plus coaching |
| <img src="docs/screenshots/10-hr-overview.jpg" alt="HR overview" /> HR overview | <img src="docs/screenshots/14-hr-hiring.jpg" alt="Blind panel" /> Blind panel with the BARS interview kit |
| <img src="docs/screenshots/15-hr-training.jpg" alt="Gap compass" /> Gap compass: needs analysis, ADDIE board, Kirkpatrick levels | <img src="docs/screenshots/16-hr-drift.jpg" alt="Drift radar" /> Drift radar with explainable factors |
| <img src="docs/screenshots/17-hr-pay.jpg" alt="Pay equity" /> Pay equity inside each band | <img src="docs/screenshots/18-hr-twin.jpg" alt="Org twin" /> Org twin: today against a scenario |
| <img src="docs/screenshots/31-mgr-rate.jpg" alt="Manager rating form" /> Manager rating with live bias notes | <img src="docs/screenshots/33-mgr-interviews.jpg" alt="Blind scorecard" /> Blind scorecard that locks each score |
| <img src="docs/screenshots/40-emp-passport.jpg" alt="Employee data passport" /> Employee data passport | <img src="docs/screenshots/50-cand-application.jpg" alt="Candidate application" /> Candidate application and slot booking |
| <img src="docs/screenshots/22-hr-audit.jpg" alt="Glass box" /> Glass box: decision log, model card, fairness check | <img src="docs/screenshots/03-login-hr.jpg" alt="Login" /> Role-first login |

## How calibration works

Every number on screen comes from pure functions in [`src/engine/index.ts`](src/engine/index.ts), so any score can be traced back to its formula.

1. Each person gets a reference score: half the mean of their peer ratings, half an evidence score from the incident ledger. The ledger counts effective and ineffective incidents across the whole year, which is what protects against recency.
2. For each manager with at least three ratings, the engine measures:
   - offset, the mean gap between their scores and the references (positive means lenient, negative means strict);
   - central tendency, how much of the team's real spread they actually use;
   - halo, how little they separate the five dimensions for one person, compared with peers;
   - recency, whether their scores follow the last 30 days of incidents more than the full year;
   - affinity, the extra points given to people from the rater's own university;
   - accuracy, the correlation between their scores and the references.
3. Calibration rescales the rater onto the company's shared 1 to 5 scale (a z-score transform), then blends that with the reference score. A rater with high accuracy is trusted more; halo and recency lower that trust.
4. Any move of 0.45 points or more becomes a proposal. It shows as a ghost card in the rack and waits in the decision column until HR signs it or keeps the manager's score with a written reason. Both outcomes go to the audit log.

Gender, age, name and religion are never inputs. Gender is used in one place, the pay equity audit. The glass box screen runs a fairness check on every cycle that shows the average calibration move for women and men and for each department.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React screens<br/>4 role areas, 26 routes]
    Store[Repository store<br/>useSyncExternalStore]
    Engine[Engine<br/>pure functions]
    LS[(localStorage<br/>demo database)]
    UI -->|actions| Store
    Store --> LS
    Store -->|DB snapshot| Engine
    Engine -->|fingerprints, calibration,<br/>drift, pay, gaps, simulation| UI
  end
  Seed[Seeded demo company<br/>deterministic PRNG] -->|first load or reset| Store
  GitHub[(GitHub repo)] -->|push to main| CF[Cloudflare Workers Builds]
  CF -->|static assets + SPA fallback| Browser
```

The app is a single-page React app served as static assets by a Cloudflare Worker. The demo data lives in the browser behind a small repository layer (`src/data/store.tsx`). That keeps the live demo free of server failure points, lets anyone reset it in one click, and means a D1 or KV backed API could replace the store later without touching a screen.

### A decision's path through the system

```mermaid
sequenceDiagram
  participant M as Manager
  participant E as Engine
  participant H as HR admin
  participant A as Audit log
  participant P as Employee passport
  M->>E: Submits ratings (live notes flag halo, leniency...)
  E->>E: Builds fingerprint, computes calibrated score
  E->>H: Proposes move as a ghost card
  alt Evidence supports it
    H->>A: Signs the move
  else Manager has context
    H->>A: Keeps manager's score, with written reason
  end
  A->>P: Employee sees the result and the reasons
```

## The demo company

Northwind Loom is a fictional 43-person product studio in Lahore. Its data is generated from a fixed seed in [`src/data/seed.ts`](src/data/seed.ts), so every demo tells the same story. Each manager was given a hidden rating habit, and the engine has to find it without reading that table:

| Manager | Hidden habit | What the demo shows |
| --- | --- | --- |
| Hamza Qureshi | Lenient | Noor and Usman both look strong until calibration separates them |
| Ayesha Raza | Strict | Mehwish, an excellent analyst, is rated 3.6; evidence supports 4.6 |
| Sana Mir | Central tendency | Hassan (star) and Zoya (struggling) both get a 3 |
| Daniyal Khan | Halo and affinity | LUMS graduates get a boost; Sara loses out |
| Omar Farooq | Recency | Nida's one bad month outweighs a strong year; Talha the reverse |
| Bilal Chaudhry | None | The fair reference rater |

Other planted stories: a 16.7% gender pay gap among account executives, two people quietly drifting toward the exit, a training course people loved that changed nothing, a resignation with a knowledge handover in progress, and probation and certification dates coming due.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| UI | React 19, TypeScript, React Router 7 | Typed components, lazy-loaded routes per screen |
| Build | Vite 8 | Fast builds, code splitting per route |
| Styling | Hand-written CSS with design tokens | One visual system with no framework defaults |
| Type | Big Shoulders Display, Archivo, Kalam (self-hosted via Fontsource) | Rack labels, interface text, marker handwriting |
| Icons | Lucide | One consistent stroke set |
| State | `useSyncExternalStore` store persisted to localStorage | No backend needed for the demo; resettable |
| Hosting | Cloudflare Workers static assets with Workers Builds | Global edge, SPA routing, deploys from GitHub on every push |

## Design

The visual system is based on the T-card planning boards that hang on office and ward walls: a steel rack, one coloured card per person, slotted by status. Columns are raters, the five rails are the shared 1 to 5 scale, and card stock colours mark departments. Red marker is reserved for bias flags and for the human decision. One crank control drives every card move, so the calibration can be scrubbed back and forth during a demo.

## Getting started

You need Node.js 20 or newer.

```bash
git clone https://github.com/abuhuraira99/parallax-hr.git
cd parallax-hr
npm install
npm run dev          # http://localhost:5173
```

Sign in from the login page by choosing a role card. The demo password is `parallax` and is filled in for you. Use "Reset demo" in the sidebar to restore the seeded data.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Run the TypeScript compiler only |

### Deploying

The repo is connected to Cloudflare Workers Builds. Every push to `main` runs `npm run build` and then `npx wrangler deploy` on Cloudflare, so the live site always matches the latest commit. Pull requests and other branches get their own preview builds. The Worker configuration in [`wrangler.jsonc`](wrangler.jsonc) serves `dist/` and falls back to `index.html` for client-side routes. Rolling back means redeploying an earlier build from the Cloudflare dashboard or reverting the commit.

## Project structure

```
src/
  main.tsx              entry: fonts, global styles, app
  App.tsx               routes and role guards
  app/                  shell (sidebar rack, top bar) and per-role navigation
  data/
    types.ts            domain model: people, jobs, ratings, incidents, candidates, courses, decisions
    seed.ts             deterministic demo company with planted rater habits
    store.tsx           repository: persistence, actions, session, toasts
  engine/
    stats.ts            mean, sd, correlation, helpers
    index.ts            fingerprints, calibration, drift, pay equity, gaps, panel checks, simulator
  ui/
    Rack.tsx            the signature rack and crank timeline
    FingerprintGlyph.tsx  bias fingerprint drawing
    kit.tsx             plates, T-cards, drawers, segmented controls, toasts
  pages/
    Landing.tsx, Login.tsx
    hr/                 13 HR admin screens
    manager/            6 manager screens
    employee/           4 employee screens
    candidate/          3 candidate screens
  styles/               tokens, base and component styles
docs/screenshots/       images used in this README
wrangler.jsonc          Cloudflare Worker config
```

## Ethics

Three commitments shape the product, and each one is visible in the app.

Privacy. Parallax stores what people wrote down on purpose: incidents, ratings, pulse answers and interview scores. It never reads email, chat, keystrokes or location. Employees can see everything held about them, add context to any incident, and switch off the use of their pulse in the drift radar. Candidates can withdraw and choose whether their profile is kept.

Bias in the model. Calibration is a statistical correction, so it can inherit bias from its inputs. If peers share a manager's prejudice, the reference score carries it too. That is why the model never sees protected characteristics and why the fairness check runs every cycle.

A human stays in charge. Every calibrated score, drift flag, hiring recommendation and pay proposal waits for a named person. Overrides need a written reason, and the decision log records who decided what and when.

## License

MIT. See [LICENSE](LICENSE).

Northwind Loom and everyone in it are fictional. No real employee data is used anywhere in this project.
