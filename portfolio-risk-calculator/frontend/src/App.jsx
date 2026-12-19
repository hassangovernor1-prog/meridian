import AppShell from './components/layout/AppShell.jsx';
import { MeridianProvider } from './state/MeridianProvider.jsx';

export default function App() {
  return (
    <MeridianProvider>
      <AppShell />
    </MeridianProvider>
  );
}