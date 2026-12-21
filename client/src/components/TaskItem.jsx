import { useEffect, useState } from 'react';
import { Icon } from '../icons.jsx';

function formatDue(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((date - today) / 86400000);
  const label =
    diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday'
    : date.toLocaleDateString(undefined, {
        weekday: 'short', month: 'short', day: 'numeric',
        year: y === today.getFullYear() ? undefined : 'numeric',
      });
  return { label, overdue: diff < 0 };
}

export default function TaskItem({ task, onUpdate, onDelete }) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [expanded, setExpanded] = useState(false);

  // Keep local drafts in step when the saved task changes (e.g. after a rollback).
  useEffect(() => setTitle(task.title), [task.title]);
  useEffect(() => setNotes(task.notes), [task.notes]);

  function saveTitle() {
    const t = title.trim();
    if (!t) return setTitle(task.title);
    if (t !== task.title) onUpdate({ title: t });
  }

  function saveNotes() {
    if (notes.trim() !== task.notes) onUpdate({ notes: notes.trim() });
  }

  const due = task.due_date ? formatDue(task.due_date) : null;

  return (
    <div className={`task${task.completed ? ' is-done' : ''}${expanded ? ' is-expanded' : ''}`}>
      <button
        className="check"
        role="checkbox"
        aria-checked={task.completed}
        aria-label={task.completed ? `Mark "${task.title}" not complete` : `Mark "${task.title}" complete`}
        onClick={() => onUpdate({ completed: !task.completed })}
      >
        <Icon name="check" size={16} />
      </button>

      <div className="task-body">
        <input
          className="task-title"
          value={title}
          maxLength={500}
          aria-label="Task title"
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') (setTitle(task.title), e.currentTarget.blur());
          }}
        />

        {expanded ? (
          <div className="task-details">
            <label className="detail-row">
              <Icon name="notes" size={18} />
              <textarea
                placeholder="Details"
                value={notes}
                rows={2}
                maxLength={5000}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={saveNotes}
              />
            </label>
            <label className="detail-row">
              <Icon name="event" size={18} />
              <input
                type="date"
                value={task.due_date ?? ''}
                aria-label="Due date"
                onChange={(e) => onUpdate({ due_date: e.target.value || null })}
              />
            </label>
          </div>
        ) : (
          <>
            {task.notes && <p className="task-notes" onClick={() => setExpanded(true)}>{task.notes}</p>}
            {due && (
              <button className={`due-chip${due.overdue && !task.completed ? ' overdue' : ''}`} onClick={() => setExpanded(true)}>
                {due.label}
              </button>
            )}
          </>
        )}
      </div>

      <div className="task-actions">
        <button
          className="icon-btn subtle"
          onClick={() => setExpanded((x) => !x)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Hide details' : 'Add details and date'}
          title={expanded ? 'Hide details' : 'Details'}
        >
          <Icon name={expanded ? 'chevronDown' : 'event'} size={18} />
        </button>
        <button className="icon-btn subtle" onClick={onDelete} aria-label={`Delete "${task.title}"`} title="Delete">
          <Icon name="trash" size={18} />
        </button>
      </div>
    </div>
  );
}
