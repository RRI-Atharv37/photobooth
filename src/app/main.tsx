import '@fontsource-variable/inter';
import './styles.css';
import { render } from 'preact';
import { LocationProvider } from 'preact-iso';
import { AppRoutes } from './routes';

const root = document.getElementById('app');
if (root === null) throw new Error('Missing #app root element');
render(
  <LocationProvider>
    <AppRoutes />
  </LocationProvider>,
  root,
);
