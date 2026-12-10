import { useMemo, useState } from 'react';
import { GraduationCap, Plus } from 'lucide-react';
import { actions, toast, useDB } from '../../data/store';
import type { AddieStage, TrainingMethod } from '../../data/types';
import { courseImpact, gaps, job, person, trainingNeeds } from '../../engine';
import { firstName, PageHead, Plate } from '../../ui/kit';
import './hr.css';
import './hr-a.css';

const ADDIE: { id: AddieStage; label: string; note: string }[] = [
  { id: 'analyze', label: 'Analyze', note: 'Find the gap' },
  { id: 'design', label: 'Design', note: 'Plan the route' },
  { id: 'develop', label: 'Develop', note: 'Build materials' },
  { id: 'implement', label: 'Implement', note: 'Run it' },
  { id: 'evaluate', label: 'Evaluate', note: 'Did it work?' },
];

const METHOD_NOTE: Record<TrainingMethod, string> = {
  Coaching: 'OJT: a senior shows the ropes',
  'Job rotation': 'OJT: planned moves between teams',
  'Task delegation': 'OJT: stretch task from the manager',
  Apprenticeship: 'OJT: classroom plus practice',
  'Just-in-time': 'OJT: bite-size, at the moment of need',
  Simulation: 'Practice a risky scenario safely',
  Understudy: 'OJT: shadow the role you’ll take over',
  Workshop: 'Classroom, group practice',
  eLearning: 'Self-paced online',
};

export default function Training() {
  const db = useDB();
  const needs = useMemo(() => trainingNeeds(db), [db]);
  const maxNeed = Math.max(1, ...needs.map((n) => n.total));
  const staff = db.people.filter((p) => p.managerId && p.status === 'active');
  const [pid, setPid] = useState('usman');
  const p = person(db, pid) ?? staff[0];
  const g = gaps(db, p);
  const recs = db.courses.filter((c) => g.some((x) => x.gap > 0 && x.skillId === c.skillId));

  const impacts = db.courses
    .map((c) => ({ c, i: courseImpact(db, c.id) }))
    .filter((x) => x.i.n > 0);
  const topReaction = impacts.reduce<typeof impacts[number] | null>((a, x) => (!a || (x.i.reaction ?? 0) > (a.i.reaction ?? 0) ? x : a), null);
  const topBehaviour = impacts.reduce<typeof impacts[number] | null>((a, x) => (!a || (x.i.behaviour ?? 0) > (a.i.behaviour ?? 0) ? x : a), null);

  return (
    <div className="page">
      <PageHead
        title="Gap compass"
        lede="Training needs analysis from Chapter 8. Every job spec is a list of required skill levels, so the gap between a person and their job is a number. Programmes follow ADDIE, and they’re judged on behaviour change, not on whether people liked the trainer."
      />

      <div className="g-main">
        <Plate title="Where the gaps are" action={<span className="xs muted">total skill points missing</span>}>
          <ul className="tr-needs">
            {needs.map((n) => (
              <li key={n.skillId}>
                <span className="small bold tr-needs__name">{n.name}</span>
                <span className="tr-needs__bar">
                  <span style={{ width: `${(n.total / maxNeed) * 100}%` }} />
                </span>
                <span className="num small bold">{n.total}</span>
                <span className="xs muted tr-needs__who">{n.people.length} people</span>
                <span className="xs tr-needs__course">{n.course ? n.course.title : <span className="red">no programme yet</span>}</span>
              </li>
            ))}
          </ul>
        </Plate>

        <Plate title="One person’s compass">
          <label className="field" style={{ marginBottom: 'var(--s3)' }}>
            <span className="field__label">Person</span>
            <select className="select" value={p.id} onChange={(e) => setPid(e.target.value)}>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {job(db, s.jobId).title}
                </option>
              ))}
            </select>
          </label>
          <SkillRadar items={g} />
          <div className="xs muted" style={{ textAlign: 'center' }}>
            dashed: what the {job(db, p.jobId).title} spec asks for · filled: {firstName(p.name)} today
          </div>
          <div className="label-caps" style={{ marginTop: 'var(--s4)' }}>
            Recommended
          </div>
          {recs.length === 0 ? (
            <p className="small muted">No gaps against the job spec. Look at the next level’s spec for growth.</p>
          ) : (
            <ul className="tr-recs">
              {recs.map((c) => {
                const enrolled = db.enrollments.some((e) => e.personId === p.id && e.courseId === c.id);
                return (
                  <li key={c.id}>
                    <div className="grow">
                      <div className="small bold">{c.title}</div>
                      <div className="xs muted">
                        {c.method} · {c.hours}h · {METHOD_NOTE[c.method]}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn--sm"
                      disabled={enrolled}
                      onClick={() => {
                        actions.enroll(p.id, c.id);
                        toast(`${firstName(p.name)} enrolled in ${c.title}`);
                      }}
                    >
                      {enrolled ? 'Enrolled' : (
                        <>
                          <Plus size={13} /> Enroll
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Plate>
      </div>

      <Plate title="ADDIE board" className="tr-addie-plate" bodyClass="tr-addie">
        {ADDIE.map((s) => {
          const cs = db.courses.filter((c) => c.stage === s.id);
          return (
            <div key={s.id} className="tr-addie__col">
              <div className="tr-addie__head">
                <span className="rack__labeltape">{s.label}</span>
                <span className="hand xs">{s.note}</span>
              </div>
              <div className="tr-addie__bay">
                {cs.length === 0 && <span className="xs muted">empty</span>}
                {cs.map((c) => {
                  const n = db.enrollments.filter((e) => e.courseId === c.id).length;
                  return (
                    <div key={c.id} className="tcard stock-people tr-course">
                      <span className="tcard__name">{c.title}</span>
                      <span className="tcard__meta">
                        {c.method} · {c.hours}h
                      </span>
                      <span className="xs tr-course__ojt">{METHOD_NOTE[c.method]}</span>
                      <span className="xs tr-course__foot">
                        <GraduationCap size={12} /> {n} enrolled · owner {firstName(person(db, c.owner)?.name ?? c.owner)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </Plate>

      <Plate title="Did it work? Kirkpatrick levels" className="tr-kirk-plate">
        <div className="tr-kirk-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Programme</th>
                <th className="r">Finished</th>
                <th className="r">L1 Reaction (1–5)</th>
                <th className="r">L2 Learning (test gain)</th>
                <th className="r">L3 Behaviour (ledger change)</th>
              </tr>
            </thead>
            <tbody>
              {impacts.map(({ c, i }) => (
                <tr key={c.id}>
                  <td className="bold">{c.title}</td>
                  <td className="r num">{i.n}</td>
                  <td className={`r num ${topReaction?.c.id === c.id ? 'bold' : ''}`}>{i.reaction?.toFixed(1)}</td>
                  <td className="r num">+{i.learning}</td>
                  <td className={`r num bold ${topBehaviour?.c.id === c.id ? 'green' : (i.behaviour ?? 0) <= 1 ? 'red' : ''}`}>
                    {(i.behaviour ?? 0) > 0 ? '+' : ''}
                    {i.behaviour?.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="tr-kirk-note">
          <span className="hand">Look closer:</span> the people who loved a course most aren’t always the ones who changed. In the
          Negotiation lab, the person who rated it 5 out of 5 gained 6 test points and no new evidence, while the one who gave it 3 gained
          35 points and logged three new effective incidents. Reaction scores alone would have picked the wrong programme to fund.
        </p>
      </Plate>
    </div>
  );
}

function SkillRadar({ items }: { items: { name: string; req: number; have: number }[] }) {
  const size = 280;
  const c = size / 2;
  const R = 92;
  const n = Math.max(3, items.length);
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, v: number) => `${(c + (R * v) / 5 * Math.cos(ang(i))).toFixed(1)},${(c + (R * v) / 5 * Math.sin(ang(i))).toFixed(1)}`;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="tr-radar" role="img" aria-label="Skill levels against the job spec">
      {[1, 2, 3, 4, 5].map((v) => (
        <polygon key={v} points={items.map((_, i) => pt(i, v)).join(' ')} fill="none" stroke="rgba(27,29,28,.12)" />
      ))}
      {items.map((_, i) => (
        <line key={i} x1={c} y1={c} x2={c + R * Math.cos(ang(i))} y2={c + R * Math.sin(ang(i))} stroke="rgba(27,29,28,.12)" />
      ))}
      <polygon points={items.map((x, i) => pt(i, x.req)).join(' ')} fill="none" stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="4 3" />
      <polygon points={items.map((x, i) => pt(i, x.have)).join(' ')} fill="rgba(142,195,230,.55)" stroke="var(--ink)" strokeWidth={1.5} />
      {items.map((x, i) =>
        x.have < x.req ? <circle key={'g' + i} cx={c + (R * x.req) / 5 * Math.cos(ang(i))} cy={c + (R * x.req) / 5 * Math.sin(ang(i))} r={4} fill="var(--red)" /> : null,
      )}
      {items.map((x, i) => {
        const lx = c + (R + 18) * Math.cos(ang(i));
        const ly = c + (R + 18) * Math.sin(ang(i));
        return (
          <text
            key={x.name}
            x={lx}
            y={ly}
            fontSize={10}
            fontWeight={x.have < x.req ? 800 : 600}
            fill={x.have < x.req ? 'var(--red-ink)' : 'var(--ink-2)'}
            textAnchor={Math.abs(Math.cos(ang(i))) < 0.2 ? 'middle' : Math.cos(ang(i)) > 0 ? 'start' : 'end'}
            dominantBaseline="middle"
            fontFamily="var(--f-ui)"
          >
            {x.name} {x.have}/{x.req}
          </text>
        );
      })}
    </svg>
  );
}
