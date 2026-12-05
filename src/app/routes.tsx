import { lazy, Route, Router } from 'preact-iso';
import { debugEnabled } from '../debug/log';
import { Home } from '../features/home/Home';
import { Result } from '../features/result/Result';
import { Review } from '../features/review/Review';

const Booth = lazy(() => import('../features/booth/Booth'));
const EvalPage = lazy(() => import('../debug/EvalPage'));

const devRoutes = debugEnabled ? [<Route key="eval" path="/dev/eval" component={EvalPage} />] : [];

function NotFound() {
  return (
    <main class="page">
      <h1>Page not found</h1>
      <a class="btn" href="/">
        Back home
      </a>
    </main>
  );
}

export function AppRoutes() {
  return (
    <Router>
      <Route path="/" component={Home} />
      <Route path="/booth" component={Booth} />
      <Route path="/review" component={Review} />
      <Route path="/result" component={Result} />
      {devRoutes}
      <Route default component={NotFound} />
    </Router>
  );
}
