# Todolist

A simple to-do app with user accounts, styled after Google Tasks in strict black and white: one column per list, an "Add a task" row, round checkboxes and a collapsible "Completed" section.

**Live:** https://todoing-7mr4.onrender.com

## Features

- Sign up, log in and log out with email and password. The session lasts 7 days and survives page refreshes.
- Signed-out visitors are sent to the login page, and every data endpoint returns `401` without a session.
- Clear errors for empty fields, a wrong email or password, and an email that's already registered.
- Multiple lists: create, rename and delete them.
- Tasks: add, edit the title inline, add notes and a due date, complete or uncomplete, and delete.

## Stack

- **Server:** Node + Express 5, PostgreSQL through `pg` (plain parameterized SQL)
- **Client:** React 18 + Vite, built into `client/dist` and served by Express. Type is Helvetica (the system copy on Apple devices, Nimbus Sans / TeX Gyre Heros / Arial elsewhere)
- **Hosting:** one Render web service plus Render Postgres, defined in [`render.yaml`](render.yaml)

```
server/
  index.js      boots the app (runs schema.sql, then listens)
  app.js        middleware, sessions, routes, static files
  auth.js       signup / login / logout / me, requireAuth
  api.js        lists and tasks endpoints
  schema.sql    tables (idempotent, applied on every boot)
  app.test.js   API smoke tests
client/src/
  App.jsx       routes and session check
  pages/        AuthPage (login/signup), Board
  components/   ListColumn, TaskItem
```

## Security

- Passwords are hashed with bcrypt (cost 12) and never logged or returned.
- Sessions are stored server-side in Postgres. The browser holds only a signed `sid` cookie set to `HttpOnly`, `SameSite=Lax` and `Secure` in production. The session id is regenerated at login to prevent fixation and destroyed at logout.
- Every list and task query is scoped by the logged-in user's id, so another user's ids return `404`. The tests check this.
- Login and signup are rate-limited (20 attempts per 15 minutes per IP). An unknown email takes as long to reject as a wrong password, so the response time doesn't reveal which emails are registered.
- Input is validated on the server: types, lengths and date format. JSON bodies are capped at 20 KB.
- `helmet` sets security headers, including a Content Security Policy.

## Run locally

Needs Node 20+ and Docker.

```bash
docker run -d --name todoing-pg -e POSTGRES_PASSWORD=pg -e POSTGRES_DB=todoing -p 127.0.0.1:5544:5432 postgres:16-alpine
npm install && npm --prefix client install
export DATABASE_URL=postgres://postgres:pg@localhost:5544/todoing
npm run dev          # API on :3000, Vite on :5173 (open this one)
npm test             # API smoke tests against the same database
```

To run the production build instead: `npm run build && npm start`, then open http://localhost:3000.

## Deploy (Render)

1. Push this repo to GitHub.
2. In Render, choose **New → Blueprint** and select the repo. `render.yaml` creates the free Postgres database and the web service, wires up `DATABASE_URL`, and generates `SESSION_SECRET`.
3. When the deploy turns green, open the `*.onrender.com` URL.

Free-tier notes: the service sleeps after 15 minutes idle, so the first request after that takes about 30 seconds. The free database expires after 30 days.
