import { lazy, Route, Router } from 'preact-iso';
import { Home } from '../features/home/Home';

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
      <Route default component={NotFound} />
    </Router>
  );
}
