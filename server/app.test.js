// Smoke tests against a real Postgres. Needs DATABASE_URL, e.g.
//   DATABASE_URL=postgres://postgres:pg@localhost:5544/todoing npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.AUTH_RATE_LIMIT = '1000';
const { createApp } = await import('./app.js');
const { migrate, pool } = await import('./db.js');

let app;
const run = Date.now();
const email = (name) => `${name}-${run}@example.com`;

before(async () => {
  await migrate();
  app = createApp();
});
after(() => pool.end());

test('signed-out visitors get 401 from list data', async () => {
  await request(app).get('/api/lists').expect(401);
  await request(app).get('/api/auth/me').expect(401);
});

test('signup validates input and rejects duplicates', async () => {
  await request(app).post('/api/auth/signup').send({ email: '', password: '' }).expect(400);
  await request(app).post('/api/auth/signup').send({ email: 'nope', password: 'longenough' }).expect(400);
  await request(app).post('/api/auth/signup').send({ email: email('short'), password: 'short' }).expect(400);
  await request(app).post('/api/auth/signup').send({ email: email('dup'), password: 'password123' }).expect(201);
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ email: email('dup').toUpperCase(), password: 'password123' })
    .expect(409);
  assert.match(res.body.error, /already exists/);
});

test('login errors are clear', async () => {
  await request(app).post('/api/auth/signup').send({ email: email('login'), password: 'password123' }).expect(201);
  await request(app).post('/api/auth/login').send({ email: email('login') }).expect(400);
  const wrong = await request(app).post('/api/auth/login').send({ email: email('login'), password: 'wrongpass' });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error, 'Wrong email or password.');
  await request(app).post('/api/auth/login').send({ email: email('nobody'), password: 'password123' }).expect(401);
});

test('session persists until logout; tasks CRUD works', async () => {
  const a = request.agent(app);
  await a.post('/api/auth/signup').send({ email: email('crud'), password: 'password123' }).expect(201);
  const me = await a.get('/api/auth/me').expect(200);
  assert.equal(me.body.user.email, email('crud'));

  const { body } = await a.get('/api/lists').expect(200);
  assert.equal(body.lists.length, 1);
  assert.equal(body.lists[0].name, 'My Tasks');
  const listId = body.lists[0].id;

  await a.post(`/api/lists/${listId}/tasks`).send({ title: '   ' }).expect(400);
  const { body: created } = await a.post(`/api/lists/${listId}/tasks`).send({ title: 'Skate' }).expect(201);
  const taskId = created.task.id;
  const { body: updated } = await a
    .patch(`/api/tasks/${taskId}`)
    .send({ completed: true, notes: 'kickflip', due_date: '2026-12-31' })
    .expect(200);
  assert.equal(updated.task.completed, true);
  assert.equal(updated.task.due_date, '2026-12-31');
  await a.delete(`/api/tasks/${taskId}`).expect(204);

  await a.post('/api/auth/logout').expect(204);
  await a.get('/api/lists').expect(401);

  await a.post('/api/auth/login').send({ email: email('crud'), password: 'password123' }).expect(200);
  await a.get('/api/lists').expect(200);
});

test("users can't see or touch each other's data", async () => {
  const alice = request.agent(app);
  const bob = request.agent(app);
  await alice.post('/api/auth/signup').send({ email: email('alice'), password: 'password123' }).expect(201);
  await bob.post('/api/auth/signup').send({ email: email('bob'), password: 'password123' }).expect(201);

  const listId = (await alice.get('/api/lists')).body.lists[0].id;
  const taskId = (await alice.post(`/api/lists/${listId}/tasks`).send({ title: 'secret' })).body.task.id;

  const bobLists = (await bob.get('/api/lists')).body.lists;
  assert.ok(bobLists.every((l) => l.id !== listId));
  await bob.patch(`/api/tasks/${taskId}`).send({ title: 'hacked' }).expect(404);
  await bob.delete(`/api/tasks/${taskId}`).expect(404);
  await bob.post(`/api/lists/${listId}/tasks`).send({ title: 'intruder' }).expect(404);
  await bob.patch(`/api/lists/${listId}`).send({ name: 'mine now' }).expect(404);
  await bob.delete(`/api/lists/${listId}`).expect(404);

  const still = (await alice.get('/api/lists')).body.lists[0].tasks;
  assert.deepEqual(still.map((t) => t.title), ['secret']);
});
