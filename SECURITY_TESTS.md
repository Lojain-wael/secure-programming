# Security Testing & Validation - Fullstack Secure Booking

This document provides ready-to-run tests for project submission evidence.

## Test Environment

- Backend: `http://localhost:4000`
- Frontend: `http://localhost:5173`
- Testing tools:
  - Automated: `npm run test:api`
  - Manual: Postman / Thunder Client / `scripts/api-test.http`

---

## 1) Authentication Bypass Test

### Objective
Ensure unauthenticated requests cannot access protected resources.

### Steps
1. Call `GET /api/bookings` without login.
2. Call `POST /api/admin/slots` without login.

### Expected
- `401 Authentication required` for protected user route
- `401` or `403` for admin route

### Actual
- Fill after execution with screenshot(s).

---

## 2) Authorization (RBAC) Test

### Objective
Ensure non-admin user cannot call admin endpoints.

### Steps
1. Login as role `user`.
2. Try:
   - `GET /api/admin/users`
   - `POST /api/admin/slots`

### Expected
- `403 Admin only`

### Actual
- Fill after execution with screenshot(s).

---

## 3) CSRF Protection Test

### Objective
Ensure state-changing requests require valid CSRF token.

### Steps
1. Login successfully.
2. Send `POST /api/bookings` **without** `_csrf`.
3. Send same request with invalid token.

### Expected
- `403 Invalid CSRF token`

### Actual
- Fill after execution with screenshot(s).

---

## 4) Input Validation Test

### Objective
Ensure malformed input is rejected server-side.

### Cases
1. Register with invalid email.
2. Register with short password.
3. Create slot with invalid date/time format.
4. Create slot with invalid capacity (<1 or >50).

### Expected
- `400` validation errors

### Actual
- Fill after execution with screenshot(s).

---

## 5) SQL Injection Resistance Test

### Objective
Ensure SQLi payloads fail and do not bypass auth.

### Steps
1. Attempt login email payload:
   - `' OR '1'='1`
2. Attempt malicious input in other text fields.

### Expected
- No auth bypass
- Validation error or invalid credentials

### Actual
- Fill after execution with screenshot(s).

---

## 6) XSS Test

### Objective
Check app behavior against script injection attempts.

### Steps
1. Try payload in name or slot-related fields:
   - `<script>alert(1)</script>`
2. Observe if script executes in UI.

### Expected
- No script execution
- Value rejected by validation or rendered harmlessly

### Actual
- Fill after execution with screenshot(s).

---

## 7) Brute Force / Rate Limiting Test

### Objective
Ensure login endpoint throttles repeated failures.

### Steps
1. Send invalid login request repeatedly (>5 times in 10 minutes).

### Expected
- `429 Too many login attempts. Try later.`

### Actual
- Fill after execution with screenshot(s).

---

## 8) Password Storage Test

### Objective
Verify passwords are never stored in plaintext.

### Steps
1. Register new user.
2. Open SQLite database and inspect `users.password_hash`.

### Expected
- Hash format (bcrypt), not plaintext

### Actual
- Fill after execution with screenshot(s).

---

## 9) Automated End-to-End API Smoke Test

### Command
```powershell
cd backend
& "C:\Program Files\nodejs\npm.cmd" run test:api
```

### Expected Output
`API smoke test passed.`

### Actual
- Verified: Passed.
