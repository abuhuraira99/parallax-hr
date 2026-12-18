import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, FileSearch, Lock, Scale, UserCheck } from 'lucide-react';
import { useDB } from '../data/store';
import { allFingerprints, calibrate, evidence, integrityIndex, person } from '../engine';
import { Crank, Rack, type RackCol } from '../ui/Rack';
import { FingerprintGlyph } from '../ui/FingerprintGlyph';
import { firstName, fmtDate } from '../ui/kit';
import './landing.css';

const ORDER = ['hamza', 'ayesha', 'sana', 'daniyal', 'omar', 'bilal'];

export default function Landing() {
  const db = useDB();
  const [t, setT] = useState(0);
  const fps = useMemo(() => allFingerprints(db).sort((a, b) => ORDER.indexOf(a.raterId) - ORDER.indexOf(b.raterId)), [db]);
  const cals = useMemo(() => calibrate(db), [db]);

  const cols: RackCol[] = useMemo(
    () =>
      fps.map((f) => {
        const p = person(db, f.raterId)!;
        return {
          id: f.raterId,
          label: firstName(p.name),
          sub: `${db.jobs.find((j) => j.id === p.jobId)?.title}`,
          flags: f.flags.length ? f.flags.map((x) => x.label.toLowerCase()) : ['fair rater'],
          cards: cals
            .filter((c) => c.raterId === f.raterId)
            .map((c) => {
              const r = person(db, c.rateeId)!;
              const ev = evidence(db, c.rateeId);
              return {
                id: c.ratingId,
                name: firstName(r.name),
                dept: r.dept,
                raw: c.raw,
                cal: c.calibrated,
                back: [`${ev.pos} good / ${ev.neg} poor incidents`, ...c.why.slice(0, 2)],
              };
            }),
        };
      }),
    [fps, cals, db],
  );

  const moved = cals.filter((c) => Math.abs(c.delta) >= 0.45).length;
  const idx = integrityIndex(db);
  const pending = db.decisions.slice(0, 4);

  return (
    <div className="landing">
      {/* ---------- header strip ---------- */}
      <header className="lp-top">
        <div className="lp-top__inner">
          <Link to="/" className="lp-brand" aria-label="Parallax home">
            <BrandMark />
            <span className="display">Parallax</span>
          </Link>
          <nav className="lp-nav" aria-label="Primary">
            <a href="#how">How it works</a>
            <a href="#before-after">Before &amp; after</a>
            <a href="#ethics">Ethics</a>
            <a href="#roles">Roles</a>
          </nav>
          <Link to="/login" className="btn btn--ink">
            Sign in
          </Link>
        </div>
      </header>

      {/* ---------- first viewport: the rack ---------- */}
      <section className="lp-hero" aria-labelledby="hero-title">
        <div className="lp-plate">
          <div className="lp-plate__screws" aria-hidden>
            <span className="screw" />
            <span className="screw" style={{ ['--turn' as string]: '-20deg' }} />
          </div>
          <div className="lp-plate__copy">
            <h1 id="hero-title" className="display lp-h1">
              Your managers rate people.
              <br />
              <span className="lp-h1__red">Parallax rates the ratings.</span>
            </h1>
            <p className="lp-lede">
              Every rater has habits. One is generous, one is harsh, one puts everyone in the middle. Parallax learns each rater’s
              habits from a year of evidence and shows where every score lands without them. Then a person makes the call.
            </p>
          </div>
          <Link to="/login" className="lp-pull" aria-label="Enter the live demo">
            <span className="lp-pull__card tcard stock-sales">
              <span className="tcard__name">Enter the live demo</span>
              <span className="tcard__meta">4 roles · no sign-up</span>
              <ArrowRight className="lp-pull__arrow" size={20} />
            </span>
          </Link>
        </div>

        <div className="lp-rackwrap">
          <div className="lp-rackhead">
            <p className="hand lp-rackhead__note">
              Northwind Loom, H2 2026 appraisal cycle. Each column is one manager, each card is a person they rated.
            </p>
            <div className="lp-rackhead__crank">
              <Crank t={t} onChange={setT} autoplay labels={['As rated', 'Calibrated']} />
            </div>
          </div>
          <Rack cols={cols} t={t} slot={52} flip decision={{ label: 'Decision', count: moved, note: 'moves wait for a human to sign' }} />
          <p className="lp-rackfoot xs muted">
            Synthetic demo data. Drag the crank to replay. Click any card to flip it and read the evidence behind the move.
          </p>
        </div>
      </section>

      {/* ---------- fingerprints ---------- */}
      <section id="how" className="lp-section" aria-labelledby="fp-title">
        <div className="lp-section__head">
          <h2 id="fp-title" className="display lp-h2">
            Six managers. Six fingerprints.
          </h2>
          <p className="lp-section__lede">
            Parallax compares each manager’s scores with the evidence ledger and with peer ratings of the same people. The gap has a
            shape, and every shape has a name HR teams know well: leniency, strictness, central tendency, halo, recency, affinity.
          </p>
        </div>
        <div className="lp-prints">
          {fps.map((f, i) => {
            const p = person(db, f.raterId)!;
            return (
              <figure key={f.raterId} className="lp-print" style={{ ['--tilt' as string]: `${(i % 2 ? 1 : -1) * (0.6 + (i % 3) * 0.3)}deg` }}>
                <FingerprintGlyph f={f} size={176} />
                <figcaption>
                  <span className="hand lp-print__name">{p.name}</span>
                  <span className="lp-print__flag">{f.flags[0]?.label ?? 'No significant bias'}</span>
                  <span className="xs muted">{f.flags[0]?.detail ?? 'Scores track the evidence. Used as the reference rater.'}</span>
                  <span className="lp-print__int num">
                    Integrity <b>{f.integrity}</b>
                  </span>
                </figcaption>
              </figure>
            );
          })}
        </div>
        <p className="lp-index">
          <span className="big-num">{idx}</span>
          <span>
            Northwind Loom’s <b>rating integrity index</b> this cycle: the average of every rater’s integrity score. It moves when
            managers change how they rate, not when HR edits a spreadsheet.
          </span>
        </p>
      </section>

      {/* ---------- before / after ---------- */}
      <section id="before-after" className="lp-section" aria-labelledby="ba-title">
        <div className="lp-section__head">
          <h2 id="ba-title" className="display lp-h2">
            What used to happen on paper
          </h2>
          <p className="lp-section__lede">One evidence graph runs underneath the whole employee lifecycle. Each module fixes one long-standing HR problem.</p>
        </div>
        <div className="lp-ledger" role="table" aria-label="Traditional HRM compared with Parallax">
          <div className="lp-ledger__row lp-ledger__row--head" role="row">
            <span role="columnheader">Module</span>
            <span role="columnheader">The paper way</span>
            <span role="columnheader">With Parallax</span>
            <span role="columnheader">HR practice</span>
          </div>
          {MODULES.map((m) => (
            <div key={m.name} className="lp-ledger__row" role="row">
              <span role="cell" className="lp-ledger__mod">
                <span className={`lp-ledger__chip tcard ${m.stock}`} aria-hidden />
                <b className="display">{m.name}</b>
              </span>
              <span role="cell" className="lp-ledger__before">{m.before}</span>
              <span role="cell" className="lp-ledger__after">{m.after}</span>
              <span role="cell" className="lp-ledger__ch hand">{m.ch}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- ethics ---------- */}
      <section id="ethics" className="lp-section lp-ethics" aria-labelledby="eth-title">
        <div className="lp-ethics__copy">
          <h2 id="eth-title" className="display lp-h2">
            The machine suggests.
            <br />A person signs.
          </h2>
          <ul className="lp-principles">
            <li>
              <Scale size={20} />
              <div>
                <b>Bias in the model is measured too.</b> Calibration never reads gender, age or name. University is used for one thing
                only: to catch a manager favouring their own alma mater.
              </div>
            </li>
            <li>
              <UserCheck size={20} />
              <div>
                <b>Nothing applies itself.</b> Every calibrated score, risk flag and hiring nudge waits in the decision column until a
                named person accepts or overrides it, and writes down why.
              </div>
            </li>
            <li>
              <Lock size={20} />
              <div>
                <b>Employees see what HR sees.</b> Each person has a data passport: their evidence, their calibrated rating, the risk
                factors about them, and switches to opt out.
              </div>
            </li>
            <li>
              <FileSearch size={20} />
              <div>
                <b>No surveillance.</b> No keystrokes, no email scanning, no webcam. Only evidence a person wrote down and can be asked
                about.
              </div>
            </li>
          </ul>
        </div>
        <div className="lp-audit plate">
          <div className="strip lp-audit__strip">
            <span className="display">Decision log</span>
            <span className="xs">live from the demo</span>
          </div>
          <ol className="lp-audit__list">
            {pending.map((d) => (
              <li key={d.id}>
                <span className={`tag ${d.outcome === 'accepted' ? 'tag--green' : d.outcome === 'overridden' ? 'tag--red' : 'tag--amber'}`}>{d.outcome}</span>
                <div>
                  <div className="small bold">{d.suggestion}</div>
                  <div className="xs muted">
                    {person(db, d.actorId)?.name ?? 'Employee'} · {fmtDate(d.at.slice(0, 10))}
                    {d.reason && ` · “${d.reason}”`}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- roles ---------- */}
      <section id="roles" className="lp-section" aria-labelledby="roles-title">
        <div className="lp-section__head">
          <h2 id="roles-title" className="display lp-h2">
            Four doors into the same rack
          </h2>
        </div>
        <div className="lp-doors">
          {ROLES.map((r) => (
            <Link key={r.role} to={`/login?role=${r.role}`} className={`lp-door tcard ${r.stock}`}>
              <span className="lp-door__who display">{r.title}</span>
              <span className="hand lp-door__as">as {r.as}</span>
              <span className="small lp-door__what">{r.what}</span>
              <span className="lp-door__go small bold">
                Open <ArrowRight size={15} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <footer className="lp-foot">
        <div className="strip lp-foot__strip">
          <span className="display lp-foot__mark">Parallax</span>
          <span className="small">See every person from more than one angle.</span>
        </div>
        <div className="lp-foot__meta xs">
          <span>
            <BookOpen size={13} /> Built on established HR practice: job analysis, structured interviewing, performance appraisal and training evaluation.
          </span>
          <span>Northwind Loom and everyone in it are fictional. No real employee data is used.</span>
        </div>
      </footer>
    </div>
  );
}

export function BrandMark({ size = 26 }: { size?: number }) {
  // two offset cards: the same person seen from two positions
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden>
      <rect x="2" y="6" width="14" height="17" rx="2" fill="var(--c-eng)" stroke="var(--ink)" strokeWidth="1.4" />
      <rect x="10" y="3" width="14" height="17" rx="2" fill="var(--c-sales)" stroke="var(--ink)" strokeWidth="1.4" />
      <path d="M9 14 L17 11" stroke="var(--red)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const MODULES = [
  { name: 'Job DNA', stock: 'stock-people', before: 'Job descriptions copied from the last posting; nobody checks the spec.', after: 'Each job is a skill vector. Hiring, training and internal moves all read from it.', ch: 'Job analysis' },
  { name: 'Blind panel', stock: 'stock-cand', before: 'Unstructured chats. First impressions, halo and similar-to-me decide.', after: 'Same questions in the same order, BARS anchors, names hidden, scores locked before the panel talks.', ch: 'Structured interviewing' },
  { name: 'Evidence ledger', stock: 'stock-ops', before: 'The manager remembers the last month at appraisal time.', after: 'Critical incidents logged all year; a coverage strip shows if the evidence is lopsided.', ch: 'Critical incident method' },
  { name: 'Calibration room', stock: 'stock-sales', before: 'A committee argues until the loudest manager wins, or HR forces a bell curve.', after: 'Each rater’s fingerprint corrects their scores. Moves are previewed as ghost cards and signed by HR.', ch: 'Rater error correction' },
  { name: 'Gap compass', stock: 'stock-eng', before: 'Same training for everyone; evaluation stops at “did you like the trainer?”', after: 'Training needs come from skill gaps; ADDIE stages tracked; impact measured at reaction, learning and behaviour.', ch: 'Training needs analysis' },
  { name: 'Drift radar', stock: 'stock-design', before: 'HR learns why someone left in the exit interview.', after: 'Explainable early-warning factors months ahead, with a stay conversation to log.', ch: 'Retention' },
  { name: 'Org twin', stock: 'stock-finance', before: 'Headcount and raise plans built in Excel with no view of the side effects.', after: 'Simulate calibration vs forced distribution, raise budget and training before committing.', ch: 'Workforce planning' },
  { name: 'Glass box', stock: 'stock-people', before: 'Decisions live in email threads; nobody can say why.', after: 'Every suggestion, acceptance and override is logged with a name and a reason.', ch: 'Ethics and accountability' },
];

const ROLES = [
  { role: 'hr', title: 'HR admin', as: 'Zara Ahmed, Head of People', what: 'Run the calibration room, read every rater’s fingerprint, watch drift, pay equity and the org twin.', stock: 'stock-people' },
  { role: 'manager', title: 'Manager', as: 'Hamza Qureshi, Eng Manager', what: 'Rate your team with live bias nudges, log evidence, score blind interviews, see your own fingerprint.', stock: 'stock-eng' },
  { role: 'employee', title: 'Employee', as: 'Mehwish Arif, Ops Analyst', what: 'Open your data passport, add context to evidence, see your calibrated rating and growth path.', stock: 'stock-ops' },
  { role: 'candidate', title: 'Candidate', as: 'Komal Asif, applicant', what: 'Track a transparent process, see what is assessed, pick an interview slot, control your data.', stock: 'stock-sales' },
];
