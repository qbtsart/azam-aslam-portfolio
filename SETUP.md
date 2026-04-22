# Portfolio Setup Guide

This project now runs as a single website backed by the local Express server in `backend/`.

## What changed

- Public portfolio projects load from the backend API.
- Contact form submissions are stored by the backend.
- Admin login is handled on the server instead of in browser `localStorage`.
- Projects and messages are persisted in `backend/data/store.json`.

## Run locally

1. Open a terminal in `backend/`
2. Install dependencies:

```bash
npm install
```

3. Start the server:

```bash
npm start
```

4. Open:

- `http://localhost:3000`
- `http://localhost:3000/admin`

## Admin credentials

Admin credentials are stored in `backend/.env`.

You can change:

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

## Data storage

Project and message data lives in:

- `backend/data/store.json`

This file is updated automatically by the backend when:

- a project is created, edited, or deleted
- a contact form is submitted

## Optional email delivery

If you want contact form emails as well as saved messages, add these values to `backend/.env`:

- `EMAIL_USER`
- `EMAIL_PASS`

If they are left empty, messages will still be saved in the admin panel.
