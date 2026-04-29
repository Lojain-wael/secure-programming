require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { body, param, validationResult } = require("express-validator");
const csrf = require("csurf");
const Database = require("better-sqlite3");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";
const NODE_ENV = process.env.NODE_ENV || "development";
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
const COOKIE_SECURE =
  process.env.COOKIE_SECURE === "true" || (NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false");
const DEFAULT_ADMIN_EMAIL = process.env.DEFAULT_ADMIN_EMAIL || "admin@local.com";
const DEFAULT_ADMIN_PASSWORD = process.env.DEFAULT_ADMIN_PASSWORD || "Admin@12345";
const DEFAULT_ADMIN_NAME = process.env.DEFAULT_ADMIN_NAME || "Default Admin";
const db = new Database(path.join(__dirname, "booking.db"));
db.pragma("foreign_keys = ON");

if (NODE_ENV === "production" && JWT_SECRET === "dev-secret-change-me") {
  console.warn("[WARN] JWT_SECRET is using a development default value.");
}

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','user')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 50),
  is_available INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  slot_id INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('booked','cancelled')),
  created_at TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(slot_id) REFERENCES slots(id)
);
CREATE TABLE IF NOT EXISTS apartments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  price_per_night REAL NOT NULL CHECK(price_per_night >= 0),
  bedrooms INTEGER NOT NULL CHECK(bedrooms >= 1),
  max_guests INTEGER NOT NULL CHECK(max_guests >= 1),
  is_available INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS apartment_bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  apartment_id INTEGER NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  guests INTEGER NOT NULL CHECK(guests >= 1),
  status TEXT NOT NULL CHECK(status IN ('booked','cancelled')),
  created_at TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(apartment_id) REFERENCES apartments(id)
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id INTEGER,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id INTEGER,
  details TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY(actor_user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_slot ON bookings(slot_id);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_apartment_bookings_user ON apartment_bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_apartment_bookings_apartment ON apartment_bookings(apartment_id);
`);

app.use(helmet());
app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

const csrfProtection = csrf({
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIE_SECURE,
  },
});
const csrfIgnoredPaths = new Set(["/api/csrf-token", "/api/health", "/api/slots", "/api/apartments"]);

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: { error: "Too many login attempts. Try later." },
});

function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
}

function authRequired(req, res, next) {
  try {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: "Authentication required." });
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (_err) {
    return res.status(401).json({ error: "Invalid session." });
  }
}

function adminRequired(req, res, next) {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only." });
  next();
}

function logAudit(actorUserId, action, entity, entityId, details = null) {
  db.prepare(
    "INSERT INTO audit_logs (actor_user_id,action,entity,entity_id,details,created_at) VALUES (?,?,?,?,?,?)"
  ).run(actorUserId, action, entity, entityId, details, new Date().toISOString());
}

function ensureDefaultAdmin() {
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(DEFAULT_ADMIN_EMAIL.toLowerCase());
  if (existing) return;

  const hash = bcrypt.hashSync(DEFAULT_ADMIN_PASSWORD, 12);
  const info = db
    .prepare("INSERT INTO users (name,email,password_hash,role,created_at) VALUES (?,?,?,?,?)")
    .run(
      DEFAULT_ADMIN_NAME,
      DEFAULT_ADMIN_EMAIL.toLowerCase(),
      hash,
      "admin",
      new Date().toISOString()
    );
  logAudit(Number(info.lastInsertRowid), "seed", "user", Number(info.lastInsertRowid), "default admin account");
  console.log(`[INFO] Default admin created: ${DEFAULT_ADMIN_EMAIL}`);
}

function ensureDefaultApartments() {
  const count = db.prepare("SELECT COUNT(*) as count FROM apartments").get().count;
  if (count > 0) return;

  const stmt = db.prepare(
    `INSERT INTO apartments (title, location, price_per_night, bedrooms, max_guests, is_available, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`
  );
  const now = new Date().toISOString();
  const seedData = [
    ["Palm View Apartment", "Dubai Marina", 420, 2, 4],
    ["City Center Studio", "Downtown Dubai", 260, 1, 2],
    ["Family Beach Flat", "Jumeirah Beach", 510, 3, 6],
    ["Business Executive Suite", "Business Bay", 350, 2, 3],
  ];
  for (const apt of seedData) stmt.run(...apt, now);
  console.log("[INFO] Seeded default apartments.");
}

function validateDateTime(date, time) {
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const timeOk = /^\d{2}:\d{2}$/.test(time);
  if (!dateOk || !timeOk) return false;
  const dt = new Date(`${date}T${time}:00`);
  return !Number.isNaN(dt.getTime());
}

app.use((req, res, next) => {
  if (csrfIgnoredPaths.has(req.path) || req.method === "GET") return next();
  return csrfProtection(req, res, next);
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "secure-booking-backend" });
});

app.get("/api/csrf-token", csrfProtection, (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});

app.get("/api/me", authRequired, (req, res) => {
  res.json({ user: req.user });
});

app.post(
  "/api/register",
  csrfProtection,
  body("name").trim().isLength({ min: 2, max: 80 }),
  body("email").trim().isEmail(),
  body("password").isLength({ min: 8, max: 64 }),
  body("role").isIn(["admin", "user"]),
  handleValidation,
  async (req, res) => {
    const { name, email, password, role } = req.body;
    const userExists = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
    if (userExists) return res.status(409).json({ error: "Email already exists." });

    const hash = await bcrypt.hash(password, 12);
    db.prepare(
      "INSERT INTO users (name,email,password_hash,role,created_at) VALUES (?,?,?,?,?)"
    ).run(name, email.toLowerCase(), hash, role, new Date().toISOString());
    const user = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
    logAudit(user.id, "register", "user", user.id, `role=${role}`);
    return res.status(201).json({ message: "Registered successfully." });
  }
);

app.post(
  "/api/login",
  loginLimiter,
  csrfProtection,
  body("email").trim().isEmail(),
  body("password").isLength({ min: 8, max: 64 }),
  handleValidation,
  async (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase());
    if (!user) return res.status(401).json({ error: "Invalid credentials." });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials." });

    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "30m" }
    );
    res.cookie("token", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: COOKIE_SECURE,
      maxAge: 30 * 60 * 1000,
    });
    logAudit(user.id, "login", "session", user.id, null);
    res.json({ message: "Login successful." });
  }
);

app.post("/api/logout", authRequired, (req, res) => {
  logAudit(req.user.id, "logout", "session", req.user.id, null);
  res.clearCookie("token");
  res.json({ message: "Logged out." });
});

app.get("/api/slots", (_req, res) => {
  const rows = db
    .prepare("SELECT id, date, time, capacity, is_available as isAvailable FROM slots ORDER BY id DESC")
    .all();
  res.json({ slots: rows });
});

app.get("/api/apartments", (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, title, location, price_per_night as pricePerNight, bedrooms, max_guests as maxGuests, is_available as isAvailable
       FROM apartments
       ORDER BY id DESC`
    )
    .all();
  res.json({ apartments: rows });
});

app.post(
  "/api/admin/slots",
  authRequired,
  adminRequired,
  csrfProtection,
  body("date").matches(/^\d{4}-\d{2}-\d{2}$/),
  body("time").matches(/^\d{2}:\d{2}$/),
  body("capacity").isInt({ min: 1, max: 50 }),
  handleValidation,
  (req, res) => {
    const { date, time, capacity } = req.body;
    if (!validateDateTime(date, time)) return res.status(400).json({ error: "Invalid date/time value." });
    const info = db
      .prepare("INSERT INTO slots (date,time,capacity,is_available) VALUES (?,?,?,1)")
      .run(date, time, capacity);
    logAudit(req.user.id, "create", "slot", Number(info.lastInsertRowid), `${date} ${time} cap=${capacity}`);
    res.status(201).json({ id: info.lastInsertRowid, message: "Slot created." });
  }
);

app.put(
  "/api/admin/slots/:id",
  authRequired,
  adminRequired,
  param("id").isInt(),
  body("date").matches(/^\d{4}-\d{2}-\d{2}$/),
  body("time").matches(/^\d{2}:\d{2}$/),
  body("capacity").isInt({ min: 1, max: 50 }),
  handleValidation,
  (req, res) => {
    const slotId = Number(req.params.id);
    const { date, time, capacity } = req.body;
    if (!validateDateTime(date, time)) return res.status(400).json({ error: "Invalid date/time value." });
    const current = db.prepare("SELECT * FROM slots WHERE id = ?").get(slotId);
    if (!current) return res.status(404).json({ error: "Slot not found." });
    db.prepare("UPDATE slots SET date = ?, time = ?, capacity = ? WHERE id = ?").run(date, time, capacity, slotId);
    logAudit(req.user.id, "update", "slot", slotId, `${date} ${time} cap=${capacity}`);
    res.json({ message: "Slot updated." });
  }
);

app.patch(
  "/api/admin/slots/:id/availability",
  authRequired,
  adminRequired,
  param("id").isInt(),
  body("isAvailable").isBoolean(),
  handleValidation,
  (req, res) => {
    const slotId = Number(req.params.id);
    const isAvailable = req.body.isAvailable ? 1 : 0;
    const info = db.prepare("UPDATE slots SET is_available = ? WHERE id = ?").run(isAvailable, slotId);
    if (!info.changes) return res.status(404).json({ error: "Slot not found." });
    logAudit(req.user.id, "update", "slot", slotId, `is_available=${isAvailable}`);
    res.json({ message: "Availability updated." });
  }
);

app.delete(
  "/api/admin/slots/:id",
  authRequired,
  adminRequired,
  param("id").isInt(),
  handleValidation,
  (req, res) => {
    const slotId = Number(req.params.id);
    db.prepare("DELETE FROM bookings WHERE slot_id = ?").run(slotId);
    const info = db.prepare("DELETE FROM slots WHERE id = ?").run(slotId);
    if (!info.changes) return res.status(404).json({ error: "Slot not found." });
    logAudit(req.user.id, "delete", "slot", slotId, null);
    res.json({ message: "Slot deleted." });
  }
);

app.get("/api/bookings", authRequired, (req, res) => {
  const rows = db
    .prepare(
      `SELECT b.id, b.status, s.date, s.time
       FROM bookings b
       JOIN slots s ON s.id = b.slot_id
       WHERE b.user_id = ?
       ORDER BY b.id DESC`
    )
    .all(req.user.id);
  res.json({ bookings: rows });
});

app.get("/api/apartment-bookings", authRequired, (req, res) => {
  const rows = db
    .prepare(
      `SELECT b.id, b.check_in as checkIn, b.check_out as checkOut, b.guests, b.status, a.title, a.location, a.price_per_night as pricePerNight
       FROM apartment_bookings b
       JOIN apartments a ON a.id = b.apartment_id
       WHERE b.user_id = ?
       ORDER BY b.id DESC`
    )
    .all(req.user.id);
  res.json({ bookings: rows });
});

app.get("/api/admin/bookings", authRequired, adminRequired, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT b.id, b.status, b.created_at as createdAt, u.name as userName, u.email as userEmail, s.date, s.time
       FROM bookings b
       JOIN users u ON u.id = b.user_id
       JOIN slots s ON s.id = b.slot_id
       ORDER BY b.id DESC`
    )
    .all();
  res.json({ bookings: rows });
});

app.get("/api/admin/apartment-bookings", authRequired, adminRequired, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT b.id, b.check_in as checkIn, b.check_out as checkOut, b.guests, b.status, b.created_at as createdAt,
              u.name as userName, u.email as userEmail,
              a.title, a.location, a.price_per_night as pricePerNight
       FROM apartment_bookings b
       JOIN users u ON u.id = b.user_id
       JOIN apartments a ON a.id = b.apartment_id
       ORDER BY b.id DESC`
    )
    .all();
  res.json({ bookings: rows });
});

app.get("/api/admin/users", authRequired, adminRequired, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, name, email, role, created_at as createdAt
       FROM users
       ORDER BY id DESC`
    )
    .all();
  res.json({ users: rows });
});

app.get("/api/admin/audit-logs", authRequired, adminRequired, (_req, res) => {
  const logs = db
    .prepare(
      `SELECT l.id, l.action, l.entity, l.entity_id as entityId, l.details, l.created_at as createdAt, u.email as actorEmail
       FROM audit_logs l
       LEFT JOIN users u ON u.id = l.actor_user_id
       ORDER BY l.id DESC
       LIMIT 100`
    )
    .all();
  res.json({ logs });
});

app.get("/api/dashboard/stats", authRequired, (req, res) => {
  if (req.user.role === "admin") {
    const usersCount = db.prepare("SELECT COUNT(*) as count FROM users").get().count;
    const slotsCount = db.prepare("SELECT COUNT(*) as count FROM slots").get().count;
    const activeBookings = db
      .prepare("SELECT COUNT(*) as count FROM bookings WHERE status = 'booked'")
      .get().count;
    return res.json({
      stats: { usersCount, slotsCount, activeBookings },
    });
  }

  const myBookings = db
    .prepare("SELECT COUNT(*) as count FROM bookings WHERE user_id = ? AND status = 'booked'")
    .get(req.user.id).count;
  return res.json({
    stats: { myBookings },
  });
});

app.post(
  "/api/apartments/:id/book",
  authRequired,
  param("id").isInt(),
  body("checkIn").matches(/^\d{4}-\d{2}-\d{2}$/),
  body("checkOut").matches(/^\d{4}-\d{2}-\d{2}$/),
  body("guests").isInt({ min: 1, max: 12 }),
  handleValidation,
  (req, res) => {
    const apartmentId = Number(req.params.id);
    const { checkIn, checkOut, guests } = req.body;
    const apartment = db.prepare("SELECT * FROM apartments WHERE id = ?").get(apartmentId);
    if (!apartment || apartment.is_available !== 1) return res.status(400).json({ error: "Apartment unavailable." });

    const checkInDate = new Date(`${checkIn}T00:00:00`);
    const checkOutDate = new Date(`${checkOut}T00:00:00`);
    if (Number.isNaN(checkInDate.getTime()) || Number.isNaN(checkOutDate.getTime()) || checkOutDate <= checkInDate) {
      return res.status(400).json({ error: "Invalid booking date range." });
    }
    if (guests > apartment.max_guests) {
      return res.status(400).json({ error: "Guest count exceeds apartment limit." });
    }

    const overlap = db
      .prepare(
        `SELECT id FROM apartment_bookings
         WHERE apartment_id = ? AND status = 'booked'
           AND NOT (check_out <= ? OR check_in >= ?)`
      )
      .get(apartmentId, checkIn, checkOut);
    if (overlap) return res.status(409).json({ error: "Apartment already booked for selected dates." });

    const info = db
      .prepare(
        "INSERT INTO apartment_bookings (user_id, apartment_id, check_in, check_out, guests, status, created_at) VALUES (?,?,?,?,?,'booked',?)"
      )
      .run(req.user.id, apartmentId, checkIn, checkOut, guests, new Date().toISOString());
    logAudit(req.user.id, "create", "apartment_booking", Number(info.lastInsertRowid), `apartment=${apartmentId}`);
    res.status(201).json({ message: "Apartment booked successfully." });
  }
);

app.post(
  "/api/bookings",
  authRequired,
  body("slotId").isInt(),
  handleValidation,
  (req, res) => {
    const slotId = Number(req.body.slotId);
    const slot = db.prepare("SELECT * FROM slots WHERE id = ?").get(slotId);
    if (!slot || slot.is_available !== 1) return res.status(400).json({ error: "Slot unavailable." });

    const existing = db
      .prepare("SELECT id FROM bookings WHERE user_id = ? AND slot_id = ? AND status = 'booked'")
      .get(req.user.id, slotId);
    if (existing) return res.status(409).json({ error: "Already booked." });

    const count = db
      .prepare("SELECT COUNT(*) as count FROM bookings WHERE slot_id = ? AND status = 'booked'")
      .get(slotId).count;
    if (count >= slot.capacity) {
      db.prepare("UPDATE slots SET is_available = 0 WHERE id = ?").run(slotId);
      return res.status(400).json({ error: "Slot is full." });
    }

    db.prepare("INSERT INTO bookings (user_id,slot_id,status,created_at) VALUES (?,?,?,?)").run(
      req.user.id,
      slotId,
      "booked",
      new Date().toISOString()
    );
    if (count + 1 >= slot.capacity) db.prepare("UPDATE slots SET is_available = 0 WHERE id = ?").run(slotId);
    const booking = db.prepare("SELECT last_insert_rowid() as id").get();
    logAudit(req.user.id, "create", "booking", booking.id, `slot=${slotId}`);
    res.status(201).json({ message: "Booked successfully." });
  }
);

app.post(
  "/api/bookings/:id/cancel",
  authRequired,
  param("id").isInt(),
  handleValidation,
  (req, res) => {
    const bookingId = Number(req.params.id);
    const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(bookingId);
    if (!booking) return res.status(404).json({ error: "Booking not found." });
    if (booking.user_id !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ error: "Not allowed." });
    }

    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId);
    db.prepare("UPDATE slots SET is_available = 1 WHERE id = ?").run(booking.slot_id);
    logAudit(req.user.id, "update", "booking", bookingId, "status=cancelled");
    res.json({ message: "Booking cancelled." });
  }
);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.use((err, _req, res, _next) => {
  if (err.code === "EBADCSRFTOKEN") return res.status(403).json({ error: "Invalid CSRF token." });
  console.error(err);
  return res.status(500).json({ error: "Internal server error." });
});

app.listen(PORT, () => {
  ensureDefaultAdmin();
  ensureDefaultApartments();
  console.log(`Backend running on http://localhost:${PORT}`);
});
