import { Accessibility, Scale } from 'lucide-react';
import { useDB, useSession } from '../../data/store';
import type { QuestionKind } from '../../data/types';
import { job } from '../../engine';
import { Empty, PageHead, Plate } from '../../ui/kit';
import '../roles.css';

const KINDS: Record<QuestionKind, { name: string; what: string; tip: string }> = {
  knowledge: { name: 'Job knowledge', what: 'The technical facts and skills the job needs.', tip: 'Talk through trade-offs, not only the answer.' },
  behavioral: { name: 'Behavioural', what: 'A real example of what you did in the past. Past behaviour is the best predictor of future behaviour.', tip: 'Situation, what you did, what happened. Be specific.' },
  situational: { name: 'Situational', what: 'A “what would you do if…” question that tests your judgement.', tip: 'Say what you’d do first and why.' },
  willingness: { name: 'Job realities', what: 'Things like travel, on-call or hours, so there are no surprises later.', tip: 'Be honest. A mismatch now saves both of us a bad hire.' },
};

export default function Guide() {
  const db = useDB();
  const id = useSession()!.personId;
  const c = db.candidates.find((x) => x.id === id);
  if (!c) return <Empty title="We couldn't find your application" />;
  const j = job(db, c.jobId);
  const kit = db.kits.find((k) => k.jobId === c.jobId);
  const counts = (kit?.questions ?? []).reduce<Record<string, number>>((a, q) => ({ ...a, [q.kind]: (a[q.kind] ?? 0) + 1 }), {});
  const skills = Object.keys(j.spec).map((s) => db.skills.find((x) => x.id === s)?.name ?? s);

  return (
    <div className="rp">
      <PageHead
        title="Interview guide"
        lede={`What the ${j.title} panel looks for and how they score it. We publish this because a fair interview shouldn't come down to who guessed the format.`}
      />
      <div className="g-main">
        <Plate title="What you'll be asked" action={<span className="tag">{kit?.questions.length ?? 0} questions</span>}>
          <div className="rp-kinds">
            {(Object.keys(KINDS) as QuestionKind[])
              .filter((k) => counts[k])
              .map((k) => (
                <div key={k} className="rp-kind">
                  <span className="display" style={{ fontSize: '1.25rem' }}>
                    {KINDS[k].name}
                  </span>
                  <span className="small">
                    {KINDS[k].what}
                    <span className="hand" style={{ display: 'block', fontSize: '1rem', marginTop: 4 }}>
                      Tip: {KINDS[k].tip}
                    </span>
                  </span>
                  <span className="tag">×{counts[k]}</span>
                </div>
              ))}
          </div>
        </Plate>
        <div className="rp">
          <Plate title="Skills in the job spec">
            <div className="rp-chips">
              {skills.map((s) => (
                <span key={s} className="tag">
                  {s}
                </span>
              ))}
            </div>
            <p className="xs muted" style={{ marginTop: 'var(--s3)' }}>
              From the job analysis for this role. Nothing outside this list is assessed.
            </p>
          </Plate>
          <Plate title="Need an adjustment?" action={<Accessibility size={18} />}>
            <p className="small">
              Extra time, a screen reader, a different time of day, an on-site interview instead of video: email{' '}
              <b>people@northwindloom.pk</b> with the subject “Adjustment”. You don't need to tell us why, and it never reaches the
              panel.
            </p>
          </Plate>
        </div>
      </div>

      <Plate title="How you're scored" action={<Scale size={18} />}>
        <div className="g3">
          <div>
            <div className="display" style={{ fontSize: '1.4rem' }}>
              1 to 5, with anchors
            </div>
            <p className="small">
              Every answer gets a score from 1 to 5. Each number has a written example of what that answer sounds like, so a 4
              means the same thing to every interviewer.
            </p>
          </div>
          <div>
            <div className="display" style={{ fontSize: '1.4rem' }}>
              Scored straight away
            </div>
            <p className="small">
              Panelists score each answer before moving on. One great or weak answer can't colour the rest, which is what the halo
              effect does.
            </p>
          </div>
          <div>
            <div className="display" style={{ fontSize: '1.4rem' }}>
              On their own, then together
            </div>
            <p className="small">
              Each panelist scores without seeing the others. If they disagree a lot, they talk through the evidence before anyone
              in HR decides.
            </p>
          </div>
        </div>
      </Plate>
    </div>
  );
}
