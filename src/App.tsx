import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DBProvider, useSession } from './data/store';
import type { Role } from './data/types';
import Shell from './app/Shell';
import Landing from './pages/Landing';
import Login from './pages/Login';
import { Toasts } from './ui/kit';

const p = (load: () => Promise<{ default: () => ReactNode }>) => lazy(load);

const HR = {
  Overview: p(() => import('./pages/hr/Overview')),
  Calibration: p(() => import('./pages/hr/Calibration')),
  Raters: p(() => import('./pages/hr/Raters')),
  Ledger: p(() => import('./pages/hr/Ledger')),
  Hiring: p(() => import('./pages/hr/Hiring')),
  Training: p(() => import('./pages/hr/Training')),
  Drift: p(() => import('./pages/hr/Drift')),
  Pay: p(() => import('./pages/hr/Pay')),
  Twin: p(() => import('./pages/hr/Twin')),
  Lifecycle: p(() => import('./pages/hr/Lifecycle')),
  People: p(() => import('./pages/hr/People')),
  PersonDetail: p(() => import('./pages/hr/PersonDetail')),
  Audit: p(() => import('./pages/hr/Audit')),
};
const MGR = {
  Team: p(() => import('./pages/manager/Team')),
  Rate: p(() => import('./pages/manager/Rate')),
  Evidence: p(() => import('./pages/manager/Evidence')),
  Interviews: p(() => import('./pages/manager/Interviews')),
  Mirror: p(() => import('./pages/manager/Mirror')),
  Stay: p(() => import('./pages/manager/Stay')),
};
const EMP = {
  Passport: p(() => import('./pages/employee/Passport')),
  MyEvidence: p(() => import('./pages/employee/MyEvidence')),
  Growth: p(() => import('./pages/employee/Growth')),
  Pulse: p(() => import('./pages/employee/Pulse')),
};
const CAND = {
  Application: p(() => import('./pages/candidate/Application')),
  Guide: p(() => import('./pages/candidate/Guide')),
  Privacy: p(() => import('./pages/candidate/Privacy')),
};

/** Only the signed-in role can open its own area. */
function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const s = useSession();
  if (!s) return <Navigate to={`/login?role=${role}`} replace />;
  if (s.role !== role) return <Navigate to={{ hr: '/hr', manager: '/manager', employee: '/me', candidate: '/candidate' }[s.role]} replace />;
  return <>{children}</>;
}

function Loading() {
  return (
    <div className="xs muted" style={{ padding: 24 }}>
      Loading…
    </div>
  );
}

export default function App() {
  return (
    <DBProvider>
      <BrowserRouter>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route
              path="/hr"
              element={
                <Guard role="hr">
                  <Shell role="hr" />
                </Guard>
              }
            >
              <Route index element={<HR.Overview />} />
              <Route path="calibration" element={<HR.Calibration />} />
              <Route path="raters" element={<HR.Raters />} />
              <Route path="ledger" element={<HR.Ledger />} />
              <Route path="hiring" element={<HR.Hiring />} />
              <Route path="training" element={<HR.Training />} />
              <Route path="drift" element={<HR.Drift />} />
              <Route path="pay" element={<HR.Pay />} />
              <Route path="twin" element={<HR.Twin />} />
              <Route path="lifecycle" element={<HR.Lifecycle />} />
              <Route path="people" element={<HR.People />} />
              <Route path="people/:id" element={<HR.PersonDetail />} />
              <Route path="audit" element={<HR.Audit />} />
            </Route>
            <Route
              path="/manager"
              element={
                <Guard role="manager">
                  <Shell role="manager" />
                </Guard>
              }
            >
              <Route index element={<MGR.Team />} />
              <Route path="rate" element={<MGR.Rate />} />
              <Route path="evidence" element={<MGR.Evidence />} />
              <Route path="interviews" element={<MGR.Interviews />} />
              <Route path="mirror" element={<MGR.Mirror />} />
              <Route path="stay" element={<MGR.Stay />} />
            </Route>
            <Route
              path="/me"
              element={
                <Guard role="employee">
                  <Shell role="employee" />
                </Guard>
              }
            >
              <Route index element={<EMP.Passport />} />
              <Route path="evidence" element={<EMP.MyEvidence />} />
              <Route path="growth" element={<EMP.Growth />} />
              <Route path="pulse" element={<EMP.Pulse />} />
            </Route>
            <Route
              path="/candidate"
              element={
                <Guard role="candidate">
                  <Shell role="candidate" />
                </Guard>
              }
            >
              <Route index element={<CAND.Application />} />
              <Route path="interview" element={<CAND.Guide />} />
              <Route path="privacy" element={<CAND.Privacy />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <Toasts />
      </BrowserRouter>
    </DBProvider>
  );
}
