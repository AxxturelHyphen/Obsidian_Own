import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';

const App = () => {
  const [version, setVersion] = useState<string>('');

  useEffect(() => {
    (async () => {
      const result = await window.monolith.getVersion();
      setVersion(result);
    })();
  }, []);

  return (
    <main style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>Monolith Notes Desktop Shell</h1>
      <p>App version: {version}</p>
      <p>This is a placeholder renderer while the full experience is implemented.</p>
    </main>
  );
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<App />);
}
