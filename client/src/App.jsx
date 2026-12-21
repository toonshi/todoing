import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api.js';
import AuthPage from './pages/AuthPage.jsx';
import Board from './pages/Board.jsx';

export default function App() {
  // undefined = still checking the session, null = signed out.
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setUser(null));
  }, []);

  if (user === undefined) return <div className="splash" aria-label="Loading" />;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage mode="login" onAuth={setUser} />} />
      <Route path="/signup" element={user ? <Navigate to="/" replace /> : <AuthPage mode="signup" onAuth={setUser} />} />
      <Route path="/" element={user ? <Board user={user} onSignedOut={() => setUser(null)} /> : <Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
