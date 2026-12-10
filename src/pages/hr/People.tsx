import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useDB } from '../../data/store';
import type { DeptId } from '../../data/types';
import { job } from '../../engine';
import { DEPT_NAME, Empty, PageHead, Seg, stockClass } from '../../ui/kit';
import './hr.css';
import './hr-b.css';

const DEPTS: DeptId[] = ['eng', 'design', 'sales', 'ops', 'finance', 'people'];

export default function People() {
  const db = useDB();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [dept, setDept] = useState<'all' | DeptId>('all');

  const people = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.people.filter(
      (p) => (dept === 'all' || p.dept === dept) && (!s || p.name.toLowerCase().includes(s) || job(db, p.jobId).title.toLowerCase().includes(s) || p.city.toLowerCase().includes(s)),
    );
  }, [db, q, dept]);

  return (
    <div className="page">
      <PageHead title="People" lede={`${db.people.length} people at Northwind Loom, racked by department. Open a card to see their job DNA, evidence and calibrated rating.`} />

      <div className="hb-toolbar">
        <label className="row" style={{ gap: 8, flex: '1 1 240px', maxWidth: 320 }}>
          <Search size={16} aria-hidden />
          <input className="input" type="search" placeholder="Search name, title or city" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
        </label>
        <Seg
          label="Department"
          value={dept}
          onChange={setDept}
          options={[{ value: 'all', label: 'All' }, ...DEPTS.map((d) => ({ value: d, label: DEPT_NAME[d] }))]}
        />
      </div>

      {people.length === 0 ? (
        <Empty title="No one matches that search">Try a first name, a job title like “analyst”, or a city.</Empty>
      ) : (
        <div className="pp-rack">
          {DEPTS.map((d) => {
            const list = people.filter((p) => p.dept === d);
            if (!list.length) return null;
            return (
              <section key={d} className="pp-dept" aria-label={DEPT_NAME[d]}>
                <div>
                  <span className="dr-dept">{DEPT_NAME[d]}</span>
                  <div className="xs muted" style={{ marginTop: 6 }}>
                    {list.length} people
                  </div>
                </div>
                <div className="pp-cards">
                  {list.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`tcard pp-card ${stockClass(p.dept)}`}
                      style={{ border: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit' }}
                      onClick={() => nav(`/hr/people/${p.id}`)}
                    >
                      <span className="tcard__name">{p.name}</span>
                      <span className="tcard__meta">{job(db, p.jobId).title}</span>
                      <span className="tcard__meta">
                        {p.city}
                        {p.status === 'leaving' ? ' · leaving' : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
