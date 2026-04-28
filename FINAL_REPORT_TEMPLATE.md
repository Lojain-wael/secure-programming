# Secure Programming Final Report Template

Use this template directly for your final PDF submission.

---

## 1. Introduction

This project implements a secure fullstack booking web application using React, Express, and SQLite.  
The goal is to satisfy both functional requirements and secure programming requirements, including secure authentication, authorization, validation, threat modeling, and security testing.

---

## 2. System Description

### 2.1 Technology Stack
- Frontend: React (Vite)
- Backend: Node.js + Express
- Database: SQLite (`better-sqlite3`)

### 2.2 Main Features
- User registration and login
- Role-based access control (`admin`, `user`)
- Slot creation and management (admin)
- Booking and cancellation (user)
- Dashboard statistics
- Audit logs

---

## 3. Functional Requirements Implementation

| Requirement | Implementation |
|---|---|
| User registration/login | `/api/register`, `/api/login`, `/api/logout` |
| Role-based access control | `authRequired`, `adminRequired` middleware |
| Database CRUD | Users, slots, bookings tables with CRUD endpoints |
| Session management | JWT in HttpOnly cookie + CSRF token flow |

---

## 4. Security Controls Implementation

| Security Requirement | Implementation |
|---|---|
| Server-side input validation | `express-validator` on API inputs |
| SQL Injection protection | Parameterized SQL statements |
| Password hashing | `bcryptjs` (`password_hash`) |
| XSS protection | Validation + safe rendering behavior |
| CSRF protection | `csurf` with token endpoint and per-request validation |
| Secure error handling | Standardized API error responses |
| Authentication/Authorization | JWT verification + role checks |
| Logging/Monitoring | `audit_logs` table |
| Brute-force mitigation | Login rate limiter |

---

## 5. Threat Modeling

Reference file: `THREAT_MODEL.md`

Include:
- Architecture diagram
- DFD
- Trust boundaries
- STRIDE analysis
- Risk assessment matrix
- Mitigation mapping

---

## 6. Security Testing Results

Reference file: `SECURITY_TESTS.md`

For each test include:
- Objective
- Steps
- Expected result
- Actual result
- Screenshot(s)

Mandatory tests:
- SQL Injection
- XSS
- Authentication/Authorization bypass

---

## 7. Risk Assessment Summary

Provide top risks and their scores (Likelihood x Impact), and explain how implemented controls reduce each risk.

---

## 8. Challenges and Lessons Learned

Example points:
- Managing CSRF + JWT cookie flow correctly
- Keeping RBAC checks on every sensitive endpoint
- Balancing usability and security controls

---

## 9. Conclusion

Summarize:
- What was built
- Which security controls were successfully implemented
- Why the final system is secure relative to project requirements

---

## 10. Repository & Run Instructions

- GitHub Repository: `<PUT_GITHUB_LINK_HERE>`
- Backend run:
  - `cd backend`
  - `copy .env.example .env`
  - `npm run dev`
- Frontend run:
  - `cd frontend`
  - `npm run dev`

---

## 11. Appendix (Optional)

- Additional screenshots
- API examples
- Automated test output (`npm run test:api`)
