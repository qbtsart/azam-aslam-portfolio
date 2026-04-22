# Portfolio Backend

Express backend for the portfolio website and admin panel.

## Features

- File-based project and message storage
- Server-side admin authentication
- Project CRUD API
- Contact form API
- Stats API
- Optional email notifications for contact submissions

## Quick start

```bash
cd backend
npm install
npm start
```

Server default:

- `http://localhost:3000`

## Environment variables

Create `backend/.env` with:

```env
PORT=3000
ADMIN_EMAIL=your-admin-email@example.com
ADMIN_PASSWORD=change-this-password
EMAIL_USER=
EMAIL_PASS=
```

## Storage

The backend persists data in:

- `backend/data/store.json`

## API endpoints

- `GET /api/health`
- `GET /api/projects`
- `GET /api/projects/:id`
- `POST /api/projects`
- `PUT /api/projects/:id`
- `DELETE /api/projects/:id`
- `POST /api/contact`
- `GET /api/messages`
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/verify`
- `GET /api/stats`

## Notes

- Admin-only routes require a valid login session.
- Contact messages are always saved, even if email delivery is not configured.
