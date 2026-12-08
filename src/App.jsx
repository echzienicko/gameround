import { useEffect, useState } from 'react';
import Landing from './components/Landing.jsx';
import SessionView from './components/SessionView.jsx';

export default function App() {
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const match = /^#\/s\/([A-Za-z0-9]+)/.exec(hash);
  const sessionId = match ? match[1].toUpperCase() : null;

  return sessionId ? <SessionView sessionId={sessionId} /> : <Landing />;
}
