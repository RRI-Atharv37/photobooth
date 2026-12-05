import { lazy, Route, Router } from 'preact-iso';
import { Home } from '../features/home/Home';
import { Review } from '../features/review/Review';

const Booth = lazy(() => import('../features/booth/Booth'));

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
      <Route default component={NotFound} />
    </Router>
  );
}
