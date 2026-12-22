import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { Icon } from '../icons.jsx';
import ListColumn from '../components/ListColumn.jsx';

export default function Board({ user, onSignedOut }) {
  const [lists, setLists] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const creating = useRef(false);

  // Run an API call; a 401 means the session ended, anything else shows a message.
  const call = useCallback(
    async (fn) => {
      try {
        setError('');
        return await fn();
      } catch (err) {
        if (err.status === 401) onSignedOut();
        else setError(err.message);
        throw err;
      }
    },
    [onSignedOut],
  );

  const load = useCallback(() => {
    setLoadError('');
    api('/lists')
      .then((d) => setLists(d.lists))
      .catch((err) => (err.status === 401 ? onSignedOut() : setLoadError(err.message)));
  }, [onSignedOut]);

  useEffect(load, [load]);

  async function signOut() {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    onSignedOut();
  }

  async function addList(e) {
    e.preventDefault();
    if (creating.current) return; // Enter and blur can both fire
    const name = newName.trim();
    if (!name) return setAdding(false);
    creating.current = true;
    try {
      const { list } = await call(() => api('/lists', { method: 'POST', body: { name } }));
      setLists((ls) => [...ls, list]);
      setNewName('');
      setAdding(false);
    } catch {
      // message already shown
    } finally {
      creating.current = false;
    }
  }

  const updateList = (id, fn) => setLists((ls) => ls.map((l) => (l.id === id ? fn(l) : l)));
  const removeList = (id) => setLists((ls) => ls.filter((l) => l.id !== id));

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo-mark"><Icon name="check" size={18} /></span>
          <span className="brand-name">Todolist</span>
        </div>
        <div className="account">
          <span className="account-email">{user.email}</span>
          <button className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out">
            <Icon name="logout" />
          </button>
        </div>
      </header>

      {error && (
        <div className="toast" role="alert">
          {error}
          <button className="icon-btn" onClick={() => setError('')} aria-label="Dismiss">
            <Icon name="close" size={18} />
          </button>
        </div>
      )}

      <main className="board">
        {loadError ? (
          <div className="board-message">
            <p>{loadError}</p>
            <button className="btn-text" onClick={load}>Try again</button>
          </div>
        ) : !lists ? (
          [0, 1, 2].map((i) => <div key={i} className="column skeleton" />)
        ) : (
          <>
            {lists.map((list) => (
              <ListColumn
                key={list.id}
                list={list}
                call={call}
                onChange={(fn) => updateList(list.id, fn)}
                onDelete={() => removeList(list.id)}
              />
            ))}
            <div className="add-list">
              {adding ? (
                <form className="column new-list" onSubmit={addList}>
                  <input
                    className="list-title-input"
                    placeholder="List name"
                    value={newName}
                    maxLength={100}
                    autoFocus
                    onChange={(e) => setNewName(e.target.value)}
                    onBlur={addList}
                    onKeyDown={(e) => e.key === 'Escape' && (setNewName(''), setAdding(false))}
                  />
                </form>
              ) : (
                <button className="fab" onClick={() => setAdding(true)} aria-label="Create new list" title="Create new list">
                  <Icon name="plus" size={28} />
                </button>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
