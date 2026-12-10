import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Check, EyeOff, ListChecks, UserCheck } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { DEMO_TODAY } from '../../data/seed';
import type { Stage } from '../../data/types';
import { job } from '../../engine';
import { Empty, fmtDate, PageHead, Plate } from '../../ui/kit';
import '../roles.css';

const STAGES: { id: Stage; name: string; what: string; when: string }[] = [
  { id: 'applied', name: 'Applied', what: 'We have your application. Nobody has judged it yet.', when: 'Day 0' },
  { id: 'screen', name: 'Screen', what: 'Your skills are checked against the job spec with your name, photo and university hidden.', when: 'Within 5 working days' },
  { id: 'panel', name: 'Panel', what: 'A structured interview with 2–3 people. Everyone is asked the same questions in the same order.', when: 'About a week after the screen' },
  { id: 'decision', name: 'Decision', what: 'Each panelist scores you on their own first. Then a person in HR makes the call and writes down why.', when: 'Within 3 working days' },
  { id: 'offer', name: 'Offer', what: 'If it’s a yes, you get a written offer with the pay band shown.', when: 'Same week' },
];

const TIMES = ['10:00', '12:30', '15:00'];

function weekdays(from: string, n: number) {
  const out: string[] = [];
  const d = new Date(from + 'T00:00:00Z');
  while (out.length < n) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export default function Application() {
  const db = useDB();
  const id = useSession()!.personId;
  const c = db.candidates.find((x) => x.id === id);
  const days = useMemo(() => weekdays(DEMO_TODAY, 7), []);
  const [pick, setPick] = useState<string | null>(null);
  if (!c) return <Empty title="We couldn't find your application" />;

  const j = job(db, c.jobId);
  const idx = STAGES.findIndex((s) => s.id === c.stage);
  const rejected = c.stage === 'rejected';
  const canBook = c.stage === 'screen' || c.stage === 'panel';
  // Deterministically mark some slots as taken by other interviews.
  const taken = (day: string, t: string) => (day.charCodeAt(9) + t.charCodeAt(1) + c.id.charCodeAt(1)) % 4 === 0;

  return (
    <div className="rp">
      <PageHead
        title={`Hi ${c.name.split(' ')[0]}`}
        lede={`Your application for ${j.title} at Northwind Loom. This page shows exactly where it is, what happens next and who decides.`}
      />

      {rejected ? (
        <Plate>
          <p className="small">
            This application is closed. If you withdrew, thank you for letting us know. If we said no, the reason is in your email,
            and you can ask for the panel's written feedback.
          </p>
        </Plate>
      ) : (
        <ol className="rp-stages" aria-label="Application stages">
          {STAGES.map((s, i) => (
            <li key={s.id} className={`rp-stage ${i < idx ? 'is-done' : i === idx ? 'is-now' : ''}`} aria-current={i === idx ? 'step' : undefined}>
              <span className="row between">
                <span className="rp-stage__name">{s.name}</span>
                {i < idx && <Check size={16} />}
              </span>
              <span className="xs">{s.what}</span>
              <span className="xs bold">{i === idx ? 'You are here' : s.when}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="rp-chips">
        <span className="tag tag--ink">
          <EyeOff size={12} /> Blind screening
        </span>
        <span className="tag tag--ink">
          <ListChecks size={12} /> Same questions for everyone
        </span>
        <span className="tag tag--ink">
          <UserCheck size={12} /> A person decides, not an algorithm
        </span>
      </div>

      <div className="g-main">
        <Plate title="Book your panel interview" action={<CalendarCheck size={18} />}>
          {!canBook ? (
            <p className="small muted">{c.slot ? `Your interview was on ${fmtDate(c.slot.slice(0, 10))}.` : 'Booking opens when you reach the panel stage.'}</p>
          ) : (
            <div className="stack">
              {c.slot && (
                <div className="tag tag--green" style={{ justifySelf: 'start' }}>
                  <Check size={12} /> Booked: {fmtDate(c.slot.slice(0, 10))} at {c.slot.slice(11, 16)}
                </div>
              )}
              <div className="rp-slots">
                {days.map((d) => (
                  <div key={d} className="rp-day">
                    <span className="label-caps">{new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                    {TIMES.map((t) => {
                      const key = `${d}T${t}`;
                      const busy = taken(d, t);
                      return (
                        <button key={t} type="button" className="rp-slot" disabled={busy} aria-pressed={(pick ?? c.slot) === key} onClick={() => setPick(key)}>
                          {t}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
              <div className="row wrap">
                <button
                  type="button"
                  className="btn btn--ink"
                  disabled={!pick || pick === c.slot}
                  onClick={() => {
                    actions.updateCandidate(c.id, { slot: pick! });
                    toast(`Booked ${fmtDate(pick!.slice(0, 10))} at ${pick!.slice(11, 16)}`);
                    setPick(null);
                  }}
                >
                  {c.slot ? 'Move my interview' : 'Confirm this slot'}
                </button>
                <span className="xs muted">45 minutes, on video or at the Lahore office. Struck-through times are taken.</span>
              </div>
            </div>
          )}
        </Plate>

        <div className="rp">
          <Plate title="Your application">
            <div className="small stack" style={{ gap: 8 }}>
              <div>
                <span className="muted">Role</span> <b>{j.title}</b>
              </div>
              <div>
                <span className="muted">Applied</span> <b>{fmtDate(c.appliedOn)}</b>
              </div>
              <div>
                <span className="muted">Interviewers see you as</span> <b>{c.alias}</b>
              </div>
              <p className="xs muted">{c.summary}</p>
            </div>
          </Plate>
          <Plate title="Before you come in">
            <p className="small">
              <Link to="/candidate/interview">Read the interview guide</Link>: what we assess, how scoring works and how to ask for
              adjustments.
            </p>
          </Plate>
        </div>
      </div>
    </div>
  );
}
