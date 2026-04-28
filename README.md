# Fullstack Secure Booking (React + Express)

This is a complete secure booking web app:
- Frontend: React (Vite)
- Backend: Express + SQLite

## Run

### 1) Backend
```powershell
cd backend
copy .env.example .env
& "C:\Program Files\nodejs\npm.cmd" run dev
```
Backend URL: `http://localhost:4000`

### Default admin (easy login)
- Email: `admin@local.com`
- Password: `Admin@12345`

> Created automatically on backend start if it does not already exist.

### 2) Frontend
```powershell
cd frontend
& "C:\Program Files\nodejs\npm.cmd" run dev
```
Frontend URL: `http://localhost:5173`

## Security Included
- Server-side input validation
- Password hashing (`bcryptjs`)
- JWT auth in HttpOnly cookie
- CSRF protection
- Role-based access control (`admin`, `user`)
- Login rate limiting
- Secure headers via `helmet`
- SQL database access through parameterized statements
- Environment-based cookie/CORS security configuration

## Database Schema (SQLite)
- `users`: id, name, email(unique), password_hash, role, created_at
- `slots`: id, date, time, capacity, is_available
- `bookings`: id, user_id(FK), slot_id(FK), status, created_at
- `audit_logs`: id, actor_user_id(FK), action, entity, entity_id, details, created_at

## API Overview
- Auth:
  - `GET /api/csrf-token`
  - `POST /api/register`
  - `POST /api/login`
  - `POST /api/logout`
  - `GET /api/me`
- Public:
  - `GET /api/health`
  - `GET /api/slots`
- User:
  - `GET /api/dashboard/stats`
  - `GET /api/bookings`
  - `POST /api/bookings`
  - `POST /api/bookings/:id/cancel`
- Admin:
  - `POST /api/admin/slots`
  - `PUT /api/admin/slots/:id`
  - `PATCH /api/admin/slots/:id/availability`
  - `DELETE /api/admin/slots/:id`
  - `GET /api/admin/users`
  - `GET /api/admin/bookings`
  - `GET /api/admin/audit-logs`

## How To Test APIs

### Option 1: Automated smoke test (recommended)
1. Run backend:
   - `cd backend`
   - `node index.js`
2. In another terminal run:
   - `cd backend`
   - `& "C:\Program Files\nodejs\npm.cmd" run test:api`
3. Success message:
   - `API smoke test passed.`

### Option 2: Manual API testing (Postman/Thunder Client)
- First call `GET /api/csrf-token` and copy token.
- Use same session/cookies for next requests.
- Send token as `_csrf` in JSON body for POST/PUT/PATCH/DELETE.
- Ready HTTP requests file: `scripts/api-test.http`

## Submission Files
- `THREAT_MODEL.md`: STRIDE + risk analysis + diagrams
- `SECURITY_TESTS.md`: test plan and validation evidence template
- `FINAL_REPORT_TEMPLATE.md`: ready structure for final PDF report
