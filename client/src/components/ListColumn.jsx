import { useState } from 'react';
import { api } from '../api.js';
import { Icon } from '../icons.jsx';
import TaskItem from './TaskItem.jsx';

export default function ListColumn({ list, call, onChange, onDelete }) {
  const [name, setName] = useState(list.name);
  const [title, setTitle] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);

  const open = list.tasks.filter((t) => !t.completed);
  const done = list.tasks.filter((t) => t.completed);

  async function rename() {
    const next = name.trim();
    if (!next || next === list.name) return setName(list.name);
    try {
      const { list: saved } = await call(() => api(`/lists/${list.id}`, { method: 'PATCH', body: { name: next } }));
      onChange((l) => ({ ...l, name: saved.name }));
    } catch {
      setName(list.name);
    }
  }

  async function remove() {
    const n = list.tasks.length;
    if (n && !window.confirm(`Delete "${list.name}" and its ${n} task${n === 1 ? '' : 's'}?`)) return;
    try {
      await call(() => api(`/lists/${list.id}`, { method: 'DELETE' }));
      onDelete();
    } catch {}
  }

  async function addTask(e) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    setTitle('');
    try {
      const { task } = await call(() => api(`/lists/${list.id}/tasks`, { method: 'POST', body: { title: t } }));
      onChange((l) => ({ ...l, tasks: [task, ...l.tasks] }));
    } catch {
      setTitle(t);
    }
  }

  async function updateTask(id, patch) {
    // Optimistic: show the change now, roll back if the server says no.
    const before = list.tasks.find((t) => t.id === id);
    onChange((l) => ({ ...l, tasks: l.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
    try {
      const { task } = await call(() => api(`/tasks/${id}`, { method: 'PATCH', body: patch }));
      onChange((l) => ({ ...l, tasks: l.tasks.map((t) => (t.id === id ? task : t)) }));
    } catch {
      onChange((l) => ({ ...l, tasks: l.tasks.map((t) => (t.id === id ? before : t)) }));
    }
  }

  async function deleteTask(id) {
    try {
      await call(() => api(`/tasks/${id}`, { method: 'DELETE' }));
      onChange((l) => ({ ...l, tasks: l.tasks.filter((t) => t.id !== id) }));
    } catch {}
  }

  return (
    <section className="column" aria-label={list.name}>
      <header className="column-header">
        <input
          className="list-title-input"
          value={name}
          maxLength={100}
          aria-label="List name"
          onChange={(e) => setName(e.target.value)}
          onBlur={rename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') (setName(list.name), e.currentTarget.blur());
          }}
        />
        <button className="icon-btn subtle" onClick={remove} aria-label={`Delete list ${list.name}`} title="Delete list">
          <Icon name="trash" />
        </button>
      </header>

      <form className="add-task" onSubmit={addTask}>
        <span className="add-task-icon"><Icon name="plus" /></span>
        <input
          placeholder="Add a task"
          value={title}
          maxLength={500}
          aria-label={`Add a task to ${list.name}`}
          onChange={(e) => setTitle(e.target.value)}
        />
      </form>

      <div className="tasks">
        {open.map((t) => (
          <TaskItem key={t.id} task={t} onUpdate={(p) => updateTask(t.id, p)} onDelete={() => deleteTask(t.id)} />
        ))}
        {!open.length && (
          <p className="empty">{done.length ? 'All tasks complete. Nice work!' : 'No tasks yet. Add one above.'}</p>
        )}
      </div>

      {done.length > 0 && (
        <div className="completed">
          <button className="completed-toggle" onClick={() => setShowCompleted((s) => !s)} aria-expanded={showCompleted}>
            <Icon name={showCompleted ? 'chevronDown' : 'chevronRight'} />
            Completed ({done.length})
          </button>
          {showCompleted &&
            done.map((t) => (
              <TaskItem key={t.id} task={t} onUpdate={(p) => updateTask(t.id, p)} onDelete={() => deleteTask(t.id)} />
            ))}
        </div>
      )}
    </section>
  );
}
