import { Router } from 'express';
import { pool } from './db.js';
import { requireAuth } from './auth.js';

export const apiRouter = Router();
apiRouter.use(requireAuth);

const TASK_COLUMNS = 'id, list_id, title, notes, due_date, completed, created_at';

class BadRequest extends Error {}

function id(param) {
  const n = Number(param);
  if (!Number.isInteger(n) || n <= 0 || n > 2147483647) throw new BadRequest('Not found.');
  return n;
}

function text(value, field, { max, required }) {
  if (typeof value !== 'string') throw new BadRequest(`${field} must be text.`);
  const v = value.trim();
  if (required && !v) throw new BadRequest(`${field} can't be empty.`);
  if (v.length > max) throw new BadRequest(`${field} must be at most ${max} characters.`);
  return v;
}

function dueDate(value) {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new BadRequest('Due date must be a date (YYYY-MM-DD).');
  }
  return value;
}

// ---- Lists ----

apiRouter.get('/lists', async (req, res) => {
  const uid = req.session.userId;
  const [lists, tasks] = await Promise.all([
    pool.query('SELECT id, name, created_at FROM lists WHERE user_id = $1 ORDER BY created_at, id', [uid]),
    pool.query(`SELECT ${TASK_COLUMNS} FROM tasks WHERE user_id = $1 ORDER BY created_at DESC, id DESC`, [uid]),
  ]);
  const byList = new Map(lists.rows.map((l) => [l.id, { ...l, tasks: [] }]));
  for (const t of tasks.rows) byList.get(t.list_id)?.tasks.push(t);
  res.json({ lists: [...byList.values()] });
});

apiRouter.post('/lists', async (req, res) => {
  const name = text(req.body?.name, 'List name', { max: 100, required: true });
  const { rows } = await pool.query(
    'INSERT INTO lists (user_id, name) VALUES ($1, $2) RETURNING id, name, created_at',
    [req.session.userId, name],
  );
  res.status(201).json({ list: { ...rows[0], tasks: [] } });
});

apiRouter.patch('/lists/:id', async (req, res) => {
  const name = text(req.body?.name, 'List name', { max: 100, required: true });
  const { rows } = await pool.query(
    'UPDATE lists SET name = $1 WHERE id = $2 AND user_id = $3 RETURNING id, name, created_at',
    [name, id(req.params.id), req.session.userId],
  );
  if (!rows[0]) return res.status(404).json({ error: 'Not found.' });
  res.json({ list: rows[0] });
});

apiRouter.delete('/lists/:id', async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM lists WHERE id = $1 AND user_id = $2', [
    id(req.params.id),
    req.session.userId,
  ]);
  if (!rowCount) return res.status(404).json({ error: 'Not found.' });
  res.status(204).end();
});

// ---- Tasks ----

apiRouter.post('/lists/:id/tasks', async (req, res) => {
  const title = text(req.body?.title, 'Title', { max: 500, required: true });
  // Insert only if the list belongs to this user.
  const { rows } = await pool.query(
    `INSERT INTO tasks (list_id, user_id, title)
     SELECT id, user_id, $3 FROM lists WHERE id = $1 AND user_id = $2
     RETURNING ${TASK_COLUMNS}`,
    [id(req.params.id), req.session.userId, title],
  );
  if (!rows[0]) return res.status(404).json({ error: 'Not found.' });
  res.status(201).json({ task: rows[0] });
});

apiRouter.patch('/tasks/:id', async (req, res) => {
  const body = req.body ?? {};
  const sets = [];
  const values = [];
  const set = (col, v) => {
    values.push(v);
    sets.push(`${col} = $${values.length}`);
  };
  if ('title' in body) set('title', text(body.title, 'Title', { max: 500, required: true }));
  if ('notes' in body) set('notes', text(body.notes, 'Notes', { max: 5000, required: false }));
  if ('due_date' in body) set('due_date', dueDate(body.due_date));
  if ('completed' in body) {
    if (typeof body.completed !== 'boolean') throw new BadRequest('completed must be true or false.');
    set('completed', body.completed);
  }
  if (!sets.length) throw new BadRequest('Nothing to update.');

  values.push(id(req.params.id), req.session.userId);
  const { rows } = await pool.query(
    `UPDATE tasks SET ${sets.join(', ')}
     WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING ${TASK_COLUMNS}`,
    values,
  );
  if (!rows[0]) return res.status(404).json({ error: 'Not found.' });
  res.json({ task: rows[0] });
});

apiRouter.delete('/tasks/:id', async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [
    id(req.params.id),
    req.session.userId,
  ]);
  if (!rowCount) return res.status(404).json({ error: 'Not found.' });
  res.status(204).end();
});

apiRouter.use((err, req, res, next) => {
  if (err instanceof BadRequest) {
    return res.status(err.message === 'Not found.' ? 404 : 400).json({ error: err.message });
  }
  next(err);
});
