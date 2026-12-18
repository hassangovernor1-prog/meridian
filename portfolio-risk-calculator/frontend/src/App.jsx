import AnalyzerPage from './pages/AnalyzerPage.jsx';

export default function App() {
  return (
    <>
      <header className="site-header">
        <h1>Portfolio Risk Calculator</h1>
        <p>Historical risk of a stock portfolio. The calculations are written in C and run in your browser.</p>
      </header>
      <main>
        <AnalyzerPage />
      </main>
      <footer className="site-footer">
        <p>
          <strong>Not investment advice.</strong> Results describe the selected historical period only and don’t
          predict future risk.
        </p>
        <p>An educational project. Live prices, when enabled, come from Twelve Data.</p>
      </footer>
    </>
  );
}
