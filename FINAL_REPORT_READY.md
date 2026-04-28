# Secure Programming Final Technical Report

## Project Information
- Course: Secure Programming
- Project Title: Fullstack Secure Booking Web Application
- Team Members: `<ADD_TEAM_MEMBERS>`
- Submission Date: `2026-04-29`
- Repository: `<ADD_GITHUB_LINK>`

---

## 1. Introduction

This project implements a secure fullstack booking web application to satisfy both functional and security requirements from the Secure Programming course project brief.  
The system allows users to register, authenticate, browse available slots, create bookings, and cancel bookings. An administrator can manage slots, monitor users and bookings, and review audit logs.

The project focuses on secure software design and implementation, including threat modeling, secure authentication, authorization enforcement, vulnerability mitigation, and security validation.

---

## 2. System Description

### 2.1 Technology Stack
- Frontend: React (Vite)
- Backend: Node.js + Express
- Database: SQLite (`better-sqlite3`)
- Authentication: JWT in HttpOnly cookie
- Security Middleware: Helmet, CSRF, rate limiting, input validation

### 2.2 Main Functionalities
- User registration and login
- Role-based access control (`user`, `admin`)
- Slot management (admin)
- Booking creation and cancellation (user)
- Dashboard with statistics
- Audit logging of sensitive actions

---

## 3. Functional Requirements Coverage

| Required Functionality | Implemented |
|---|---|
| User registration and login | Yes (`/api/register`, `/api/login`, `/api/logout`) |
| Role-based access control (>=2 roles) | Yes (`admin`, `user`) |
| Database integration (CRUD) | Yes (users, slots, bookings) |
| Session management | Yes (JWT cookie + CSRF token flow) |

---

## 4. Security Requirements Coverage

| Security Requirement | Implementation |
|---|---|
| Server-side input validation | `express-validator` on API inputs |
| SQL Injection prevention | Parameterized SQL statements |
| Password hashing | `bcryptjs` with salted hash |
| XSS protection | Input constraints + safe rendering behavior |
| CSRF protection | `csurf` token required for state-changing requests |
| Secure error handling | Standardized, non-sensitive API error responses |
| AuthN/AuthZ enforcement | JWT auth middleware + admin middleware |
| Basic logging/monitoring | `audit_logs` table for critical actions |
| Brute-force mitigation | Login rate limiting (`express-rate-limit`) |

---

## 5. Secure Design and Threat Modeling

Detailed file: `THREAT_MODEL.md`

### 5.1 Architecture
Client (browser) communicates with React frontend, which calls protected backend APIs. Backend validates requests, enforces authorization, and persists data in SQLite.

### 5.2 DFD
User input -> API validation/auth checks -> DB operations -> response to client.

### 5.3 Trust Boundaries
1. Client-browser boundary (untrusted input)
2. Backend-DB boundary (trusted internal, still validated)
3. Session/cookie boundary (token and csrf validation)

### 5.4 STRIDE Summary
- **S**poofing: mitigated with JWT verification
- **T**ampering: mitigated with validation + RBAC
- **R**epudiation: mitigated with audit logs
- **I**nformation disclosure: mitigated with generic error handling and limited data exposure
- **D**oS: mitigated with login rate limiting
- **E**levation of privilege: mitigated with strict admin middleware

### 5.5 Risk Matrix
Risk scores were calculated using Likelihood x Impact and documented in `THREAT_MODEL.md`.

---

## 6. Security Testing and Validation

Detailed file: `SECURITY_TESTS.md`

The following tests are documented and ready for submission evidence:
- Authentication bypass test
- Authorization/RBAC test
- CSRF token validation test
- Input validation tests
- SQL Injection attempt
- XSS attempt
- Brute-force/rate-limit test
- Password storage verification
- Automated API smoke test

### 6.1 Automated API Smoke Test
Command:
```powershell
cd backend
npm run test:api
```
Observed output:
`API smoke test passed.`

### 6.2 Evidence Placeholders
Add screenshots for the following:
- `<ADD_SCREENSHOT_AUTH_BYPASS>`
- `<ADD_SCREENSHOT_RBAC_FORBIDDEN>`
- `<ADD_SCREENSHOT_CSRF_403>`
- `<ADD_SCREENSHOT_SQLI_ATTEMPT>`
- `<ADD_SCREENSHOT_XSS_ATTEMPT>`
- `<ADD_SCREENSHOT_RATE_LIMIT_429>`
- `<ADD_SCREENSHOT_PASSWORD_HASH_DB>`

### 6.3 Mandatory Course Security Tests

The three mandatory tests required by the project brief are covered as follows:

| Mandatory Test | Test Location | Expected Secure Result |
|---|---|---|
| SQL Injection attempt | `SECURITY_TESTS.md` section 5 | No auth bypass, request rejected |
| XSS attempt | `SECURITY_TESTS.md` section 6 | No script execution in UI |
| Authentication bypass attempt | `SECURITY_TESTS.md` section 1 | `401/403` for unauthorized access |

---

## 7. Code Quality and Documentation

The codebase is separated into:
- `frontend/` for UI (React)
- `backend/` for API and database logic
- `scripts/` for API testing helpers

Documentation includes:
- `README.md` (setup/run/testing)
- `THREAT_MODEL.md`
- `SECURITY_TESTS.md`
- `FINAL_REPORT_TEMPLATE.md`

---

## 8. Challenges and Lessons Learned

### Challenges
- Correct integration of JWT cookie auth with CSRF token validation
- Enforcing RBAC on all sensitive endpoints
- Maintaining usability while adding security controls

### Lessons Learned
- Security must be enforced server-side, not only client-side
- Threat modeling helps identify missing controls early
- Automated smoke tests reduce regression risk

---

## 9. Conclusion

The project successfully delivered a functional and secure booking web application.  
Core security controls requested in the project brief were implemented and validated through manual and automated tests.  
The final system demonstrates secure coding practices, access control enforcement, vulnerability mitigation, and traceability through audit logging.

---

## 10. Final Submission Checklist

Before exporting to PDF and submitting:

1. Replace project metadata placeholders:
   - `<ADD_TEAM_MEMBERS>`
   - `<ADD_GITHUB_LINK>`
2. Add real screenshots for all listed security tests in section 6.2.
3. Ensure `SECURITY_TESTS.md` has completed "Actual" results for SQL Injection, XSS, and Authentication bypass tests.
4. Export this file as PDF and submit with:
   - `THREAT_MODEL.md`
   - `SECURITY_TESTS.md`
   - Repository link

---

## 11. Appendix

### A) Run Instructions
Backend:
```powershell
cd backend
copy .env.example .env
npm run dev
```

Frontend:
```powershell
cd frontend
npm run dev
```

### B) API Test Helpers
- Automated: `npm run test:api`
- Manual requests: `scripts/api-test.http`
