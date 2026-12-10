import { useMemo } from 'react';
import { Check, GraduationCap, Send } from 'lucide-react';
import { actions, toast, useDB, useSession } from '../../data/store';
import { fit, gaps, job, person } from '../../engine';
import { DEPT_NAME, Empty, PageHead, Plate, stockClass } from '../../ui/kit';
import '../roles.css';

function Pips({ have, req }: { have: number; req: number }) {
  return (
    <span className="rp-pips" aria-label={`${have} of ${req} required`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`rp-pip ${n <= have ? 'is-have' : n <= req ? 'is-gap' : ''}`} />
      ))}
    </span>
  );
}

export default function Growth() {
  const db = useDB();
  const me = useSession()!.personId;
  const p = person(db, me);
  const mine = useMemo(() => (p ? gaps(db, p) : []), [db, p]);
  if (!p) return <Empty title="We couldn't find your record" />;

  const gapSkills = mine.filter((g) => g.gap > 0).map((g) => g.skillId);
  const courses = db.courses.filter((c) => gapSkills.includes(c.skillId));
  const enrolled = db.enrollments.filter((e) => e.personId === me);
  const openings = db.jobs.filter((j) => j.open && j.id !== p.jobId).map((j) => ({ j, f: fit(db, p, j.id), g: gaps(db, p, j.id) })).sort((a, b) => b.f - a.f);
  const applied = new Set(db.decisions.filter((d) => d.actorId === me && d.kind === 'promotion').map((d) => d.subjectId));

  return (
    <div className="rp">
      <PageHead
        title="Growth path"
        lede="Your skills against what your job actually asks for. Training is picked for your gaps, not handed out the same to everyone. Below that are openings inside Northwind Loom you could move into."
      />
      <div className="g2">
        <Plate title={`Gaps for ${job(db, p.jobId).title}`} action={<span className="tag">{fit(db, p, p.jobId)}% match</span>}>
          {mine.map((g) => (
            <div key={g.skillId} className="rp-gap-row">
              <span className="small bold">{g.name}</span>
              <Pips have={g.have} req={g.req} />
              <span className={`xs bold ${g.gap ? 'red' : 'green'}`}>{g.gap ? `${g.gap} to go` : 'met'}</span>
            </div>
          ))}
          <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
            Filled = your level. Dashed red = what the job spec asks for that you don't have yet.
          </p>
        </Plate>

        <Plate title="Training picked for your gaps" action={<GraduationCap size={18} />}>
          {courses.length === 0 ? (
            <p className="small muted">You meet the spec for your role. Ask your manager about a stretch assignment.</p>
          ) : (
            <div className="stack">
              {courses.map((c) => {
                const e = enrolled.find((x) => x.courseId === c.id);
                return (
                  <div key={c.id} className="row between wrap" style={{ paddingBottom: 10, borderBottom: '1px solid rgba(27,29,28,.1)' }}>
                    <div>
                      <div className="small bold">{c.title}</div>
                      <div className="xs muted">
                        {c.method} · {c.hours} h · builds {db.skills.find((s) => s.id === c.skillId)?.name}
                      </div>
                    </div>
                    {e ? (
                      <span className="tag tag--green">
                        <Check size={12} /> {e.status}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--sm btn--ink"
                        onClick={() => {
                          actions.enroll(me, c.id);
                          toast(`Requested a place on ${c.title}`);
                        }}
                      >
                        Request a place
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
            Each course is measured on what changed afterwards, not only on whether you liked it.
          </p>
        </Plate>
      </div>

      <Plate title="Openings inside the company" action={<span className="tag">{openings.length} open</span>}>
        {openings.length === 0 ? (
          <p className="small muted">No internal openings right now.</p>
        ) : (
          <div className="rp-reports">
            {openings.map(({ j, f, g }) => {
              const done = applied.has(j.id);
              return (
                <article key={j.id} className={`tcard ${stockClass(j.dept)} rp-opening`}>
                  <div className="tcard__name">{j.title}</div>
                  <div className="tcard__meta">{DEPT_NAME[j.dept]} · level {j.level}</div>
                  <div className="row">
                    <span className="rp-opening__fit num">{f}%</span>
                    <span className="xs">fit with your skills</span>
                  </div>
                  <div className="xs">
                    {g.filter((x) => x.gap > 0).length === 0
                      ? 'You meet every skill on the spec.'
                      : `To close: ${g
                          .filter((x) => x.gap > 0)
                          .map((x) => x.name)
                          .join(', ')}`}
                  </div>
                  <button
                    type="button"
                    className="btn btn--sm"
                    disabled={done}
                    onClick={() => {
                      actions.decide({ actorId: me, kind: 'promotion', subjectId: j.id, suggestion: `${p.name} applied internally for ${j.title} (fit ${f}%)`, outcome: 'pending', reason: '' });
                      toast(`Your interest in ${j.title} went to the People team`);
                    }}
                  >
                    {done ? (
                      <>
                        <Check size={14} /> Interest sent
                      </>
                    ) : (
                      <>
                        <Send size={14} /> I'm interested
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        )}
        <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
          Internal openings are posted here before they go outside (Chapter 5). Your manager isn't told until you're shortlisted.
        </p>
      </Plate>
    </div>
  );
}
