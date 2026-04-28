# Threat Model - Fullstack Secure Booking

## 1) System Overview

Application type: Fullstack booking web app.

- Frontend: React (Vite)
- Backend: Node.js + Express
- Database: SQLite (`better-sqlite3`)
- Auth: JWT in HttpOnly cookie
- Security controls: CSRF, input validation, RBAC, rate limiting, secure headers

---

## 2) Architecture (High Level)

```mermaid
flowchart LR
    U[User Browser] -->|HTTPS/HTTP Requests| FE[React Frontend]
    FE -->|/api calls + cookies + csrf token| BE[Express Backend]
    BE --> DB[(SQLite Database)]
    BE --> LOG[(audit_logs table)]
```

---

## 3) Data Flow Diagram (DFD)

```mermaid
flowchart TD
    A[User] --> B[Register/Login Form]
    B --> C[Express API]
    C --> D[(users table)]
    C --> E[(slots table)]
    C --> F[(bookings table)]
    C --> G[(audit_logs table)]
    C --> H[JSON Response]
    H --> A
```

---

## 4) Trust Boundaries

1. Browser <-> Backend API  
   - Untrusted boundary (client-controlled input)
2. Backend <-> Database  
   - Trusted internal boundary
3. Session/Cookie boundary  
   - JWT stored in secure HttpOnly cookie; validated server-side

---

## 5) Assets

- User accounts and credentials
- Authentication sessions (JWT cookie)
- CSRF token
- Booking records
- Admin-only controls (slot management, users list)
- Audit logs

---

## 6) STRIDE Analysis

## S - Spoofing
- **Threat:** Attacker tries to impersonate user/admin.
- **Impact:** Unauthorized access.
- **Mitigations:**
  - JWT validation on each protected route
  - HttpOnly cookie for token
  - Role checks (`adminRequired`)

## T - Tampering
- **Threat:** Modify request fields (`slotId`, `role`, etc.).
- **Impact:** Data corruption or unauthorized actions.
- **Mitigations:**
  - Server-side validation (`express-validator`)
  - RBAC checks
  - CSRF validation on state-changing requests

## R - Repudiation
- **Threat:** User denies performing actions.
- **Impact:** Lack of accountability.
- **Mitigations:**
  - `audit_logs` table stores actor, action, entity, timestamp

## I - Information Disclosure
- **Threat:** Sensitive data leaked in responses/errors.
- **Impact:** Privacy/security breach.
- **Mitigations:**
  - Generic error messages
  - No password plaintext storage (bcrypt hash)
  - Limited user data exposure in APIs

## D - Denial of Service
- **Threat:** Brute-force login or request flooding.
- **Impact:** Service degradation.
- **Mitigations:**
  - Login rate limiting (`express-rate-limit`)
  - Input validation and bounded payload handling

## E - Elevation of Privilege
- **Threat:** Normal user attempts admin endpoints.
- **Impact:** Full system compromise.
- **Mitigations:**
  - Auth middleware + strict admin middleware
  - Protected admin APIs only

---

## 7) Risk Assessment (Likelihood x Impact)

| Threat | Likelihood (1-5) | Impact (1-5) | Risk |
|---|---:|---:|---:|
| Account spoofing | 2 | 4 | 8 |
| Request tampering | 3 | 4 | 12 |
| Brute-force login | 3 | 3 | 9 |
| Privilege escalation | 2 | 5 | 10 |
| Data leakage | 2 | 4 | 8 |

---

## 8) Additional Recommendations

- Enforce HTTPS in deployment
- Rotate JWT secret and keep in environment only
- Add automated integration tests in CI
- Add backup/restore policy for SQLite DB
- Add account lockout after repeated failed login attempts (beyond rate limiting)
