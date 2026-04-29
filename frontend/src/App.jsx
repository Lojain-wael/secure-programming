import { useEffect, useMemo, useState } from "react";
import "./App.css";

const views = {
  home: "home",
  login: "login",
  register: "register",
  dashboard: "dashboard",
  admin: "admin",
  bookings: "bookings",
  audit: "audit",
};

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || (data.errors && data.errors[0]?.msg) || "Request failed");
  return data;
}

function App() {
  const [view, setView] = useState(views.register);
  const [alert, setAlert] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState({});
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [slots, setSlots] = useState([]);
  const [apartments, setApartments] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [apartmentBookings, setApartmentBookings] = useState([]);
  const [adminBookings, setAdminBookings] = useState([]);
  const [adminApartmentBookings, setAdminApartmentBookings] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [stats, setStats] = useState({});
  const [registerForm, setRegisterForm] = useState({ name: "", email: "", password: "" });
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [slotForm, setSlotForm] = useState({ date: "", time: "", capacity: 1 });
  const [slotEdit, setSlotEdit] = useState({ id: "", date: "", time: "", capacity: 1 });
  const [fieldErrors, setFieldErrors] = useState({});
  const [userSearch, setUserSearch] = useState("");
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("all");
  const [auditSearch, setAuditSearch] = useState("");
  const [usersPage, setUsersPage] = useState(1);
  const [bookingsPage, setBookingsPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const [apartmentForm, setApartmentForm] = useState({});

  const isAdmin = useMemo(() => user?.role === "admin", [user]);

  const loadCsrf = async () => {
    const data = await api("/api/csrf-token");
    setCsrfToken(data.csrfToken);
  };

  const loadUser = async () => {
    try {
      const data = await api("/api/me");
      setUser(data.user);
      setView(views.dashboard);
    } catch {
      setUser(null);
      setView(views.register);
    }
  };

  const loadSlots = async () => {
    const data = await api("/api/slots");
    setSlots(data.slots);
  };

  const loadApartments = async () => {
    const data = await api("/api/apartments");
    setApartments(data.apartments);
    setApartmentForm((prev) => {
      const next = { ...prev };
      for (const apt of data.apartments) {
        if (!next[apt.id]) next[apt.id] = { checkIn: "", checkOut: "", guests: 1 };
      }
      return next;
    });
  };

  const loadBookings = async () => {
    if (!user) return;
    const data = await api("/api/bookings");
    setBookings(data.bookings);
  };

  const loadApartmentBookings = async () => {
    if (!user) return;
    const data = await api("/api/apartment-bookings");
    setApartmentBookings(data.bookings);
  };

  const loadStats = async () => {
    if (!user) return;
    const data = await api("/api/dashboard/stats");
    setStats(data.stats || {});
  };

  const loadAdminData = async () => {
    if (!isAdmin) return;
    const [usersData, bookingsData, apartmentBookingsData] = await Promise.all([
      api("/api/admin/users"),
      api("/api/admin/bookings"),
      api("/api/admin/apartment-bookings"),
    ]);
    setAdminUsers(usersData.users);
    setAdminBookings(bookingsData.bookings);
    setAdminApartmentBookings(apartmentBookingsData.bookings);
  };

  const loadAuditLogs = async () => {
    if (!isAdmin) return;
    const data = await api("/api/admin/audit-logs");
    setAuditLogs(data.logs);
  };

  useEffect(() => {
    loadCsrf();
    loadSlots();
    loadApartments();
    loadUser();
  }, []);

  useEffect(() => {
    if (user) {
      loadBookings();
      loadApartmentBookings();
    }
  }, [user]);

  useEffect(() => {
    if (user) loadStats();
    if (isAdmin) loadAdminData();
  }, [user, isAdmin]);

  useEffect(() => {
    if (!user && (view === views.dashboard || view === views.bookings || view === views.admin || view === views.audit)) {
      setView(views.register);
      return;
    }
    if (user && !isAdmin && (view === views.admin || view === views.audit)) {
      notify("error", "Admin area is restricted.");
      setView(views.dashboard);
    }
  }, [user, isAdmin, view]);

  const notify = (type, text) => setAlert({ type, text });
  const isBusy = Object.values(loading).some(Boolean);
  const isLoading = (key) => Boolean(loading[key]);
  const withLoading = async (key, action) => {
    try {
      setLoading((prev) => ({ ...prev, [key]: true }));
      await action();
    } finally {
      setLoading((prev) => ({ ...prev, [key]: false }));
    }
  };

  const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validateDate = (date) => /^\d{4}-\d{2}-\d{2}$/.test(date);
  const validateTime = (time) => /^\d{2}:\d{2}$/.test(time);

  const validateRegister = () => {
    const errors = {};
    if ((registerForm.name || "").trim().length < 2) errors.registerName = "Name must be at least 2 characters.";
    if (!validateEmail(registerForm.email || "")) errors.registerEmail = "Enter a valid email.";
    if ((registerForm.password || "").length < 8) errors.registerPassword = "Password must be at least 8 characters.";
    setFieldErrors((prev) => ({ ...prev, ...errors }));
    return Object.keys(errors).length === 0;
  };

  const validateLogin = () => {
    const errors = {};
    if (!validateEmail(loginForm.email || "")) errors.loginEmail = "Enter a valid email.";
    if ((loginForm.password || "").length < 8) errors.loginPassword = "Password must be at least 8 characters.";
    setFieldErrors((prev) => ({ ...prev, ...errors }));
    return Object.keys(errors).length === 0;
  };

  const validateSlotForm = (prefix, payload) => {
    const errors = {};
    if (!validateDate(payload.date || "")) errors[`${prefix}Date`] = "Date must be YYYY-MM-DD.";
    if (!validateTime(payload.time || "")) errors[`${prefix}Time`] = "Time must be HH:MM.";
    const cap = Number(payload.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 50) errors[`${prefix}Capacity`] = "Capacity must be between 1 and 50.";
    setFieldErrors((prev) => ({ ...prev, ...errors }));
    return Object.keys(errors).length === 0;
  };

  const paginate = (items, page, pageSize = 5) => {
    const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
    const current = Math.min(page, totalPages);
    const start = (current - 1) * pageSize;
    return {
      totalPages,
      current,
      data: items.slice(start, start + pageSize),
    };
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return adminUsers;
    return adminUsers.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [adminUsers, userSearch]);

  const filteredAdminBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return adminBookings.filter((b) => {
      const matchesSearch =
        !q ||
        b.userName.toLowerCase().includes(q) ||
        b.userEmail.toLowerCase().includes(q) ||
        String(b.id).includes(q);
      const matchesStatus = bookingStatusFilter === "all" || b.status === bookingStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [adminBookings, bookingSearch, bookingStatusFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        (l.actorEmail || "").toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.entity.toLowerCase().includes(q) ||
        (l.details || "").toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const usersPaginated = useMemo(() => paginate(filteredUsers, usersPage), [filteredUsers, usersPage]);
  const bookingsPaginated = useMemo(
    () => paginate(filteredAdminBookings, bookingsPage),
    [filteredAdminBookings, bookingsPage]
  );
  const auditPaginated = useMemo(() => paginate(filteredAuditLogs, auditPage), [filteredAuditLogs, auditPage]);

  const onRegister = async (e) => {
    e.preventDefault();
    if (!validateRegister()) return;
    await withLoading("register", async () => {
      try {
        await api("/api/register", {
          method: "POST",
          body: JSON.stringify({ ...registerForm, role: "user", _csrf: csrfToken }),
        });
        notify("success", "Registered successfully. Please login.");
        setView(views.login);
        setRegisterForm({ name: "", email: "", password: "" });
        await loadCsrf();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  const onLogin = async (e) => {
    e.preventDefault();
    if (!validateLogin()) return;
    await withLoading("login", async () => {
      try {
        await api("/api/login", {
          method: "POST",
          body: JSON.stringify({ ...loginForm, _csrf: csrfToken }),
        });
        await loadUser();
        await loadSlots();
        await loadApartments();
        await loadBookings();
        await loadApartmentBookings();
        await loadStats();
        const me = await api("/api/me");
        if (me.user.role === "admin") await loadAdminData();
        notify("success", "Logged in successfully.");
        setView(views.dashboard);
        setLoginForm({ email: "", password: "" });
        await loadCsrf();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  const onLogout = async () => {
    await withLoading("logout", async () => {
      try {
        await api("/api/logout", { method: "POST", body: JSON.stringify({ _csrf: csrfToken }) });
        setUser(null);
        setBookings([]);
        setApartmentBookings([]);
        setAdminApartmentBookings([]);
        setView(views.home);
        notify("success", "Logged out.");
        await loadCsrf();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  const onCreateSlot = async (e) => {
    e.preventDefault();
    if (!validateSlotForm("slot", slotForm)) return;
    await withLoading("createSlot", async () => {
      try {
        await api("/api/admin/slots", {
          method: "POST",
          body: JSON.stringify({ ...slotForm, capacity: Number(slotForm.capacity), _csrf: csrfToken }),
        });
        notify("success", "Slot created.");
        setSlotForm({ date: "", time: "", capacity: 1 });
        await loadSlots();
        await loadCsrf();
        await loadAdminData();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  const onUpdateSlot = async (e) => {
    e.preventDefault();
    if (!slotEdit.id) return;
    if (!validateSlotForm("slotEdit", slotEdit)) return;
    await withLoading("updateSlot", async () => {
      try {
        await api(`/api/admin/slots/${slotEdit.id}`, {
          method: "PUT",
          body: JSON.stringify({
            date: slotEdit.date,
            time: slotEdit.time,
            capacity: Number(slotEdit.capacity),
            _csrf: csrfToken,
          }),
        });
        notify("success", "Slot updated.");
        setSlotEdit({ id: "", date: "", time: "", capacity: 1 });
        await loadSlots();
        await loadCsrf();
        await loadAdminData();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  const onDeleteSlot = async (id) => {
    await withLoading(`deleteSlot-${id}`, async () => {
      try {
        await api(`/api/admin/slots/${id}`, {
          method: "DELETE",
          body: JSON.stringify({ _csrf: csrfToken }),
        });
        notify("success", "Slot deleted.");
        await loadSlots();
        await loadCsrf();
        await loadAdminData();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  const onToggleAvailability = async (id, isAvailable) => {
    await withLoading(`toggleSlot-${id}`, async () => {
      try {
        await api(`/api/admin/slots/${id}/availability`, {
          method: "PATCH",
          body: JSON.stringify({ isAvailable: !Boolean(isAvailable), _csrf: csrfToken }),
        });
        notify("success", "Availability updated.");
        await loadSlots();
        await loadCsrf();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  const onBook = async (slotId) => {
    await withLoading(`book-${slotId}`, async () => {
      try {
        await api("/api/bookings", {
          method: "POST",
          body: JSON.stringify({ slotId, _csrf: csrfToken }),
        });
        notify("success", "Booked successfully.");
        await loadSlots();
        await loadBookings();
        await loadStats();
        await loadCsrf();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  const onBookApartment = async (apartmentId) => {
    const payload = apartmentForm[apartmentId] || { checkIn: "", checkOut: "", guests: 1 };
    await withLoading(`bookApartment-${apartmentId}`, async () => {
      try {
        await api(`/api/apartments/${apartmentId}/book`, {
          method: "POST",
          body: JSON.stringify({
            checkIn: payload.checkIn,
            checkOut: payload.checkOut,
            guests: Number(payload.guests || 1),
            _csrf: csrfToken,
          }),
        });
        notify("success", "Apartment booked successfully.");
        await loadApartmentBookings();
        if (isAdmin) await loadAdminData();
        await loadCsrf();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  const onCancel = async (id) => {
    await withLoading(`cancel-${id}`, async () => {
      try {
        await api(`/api/bookings/${id}/cancel`, {
          method: "POST",
          body: JSON.stringify({ _csrf: csrfToken }),
        });
        notify("success", "Booking cancelled.");
        await loadSlots();
        await loadBookings();
        await loadStats();
        await loadCsrf();
      } catch (err) {
        notify("error", err.message);
      }
    });
  };

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>Secure Booking</h1>
          <p className="topbar-subtitle">Modern booking platform with secure access control.</p>
        </div>
        <nav>
          <button onClick={() => setView(views.home)}>Home</button>
          {!user && <button onClick={() => setView(views.register)}>Register</button>}
          {!user && <button onClick={() => setView(views.login)}>Login</button>}
          {user && <button onClick={() => setView(views.dashboard)}>Dashboard</button>}
          {user && <button onClick={() => setView(views.bookings)}>My Bookings</button>}
          {isAdmin && <button onClick={() => setView(views.admin)}>Admin</button>}
          {isAdmin && <button onClick={() => { loadAuditLogs(); setView(views.audit); }}>Audit Logs</button>}
          {user && <button onClick={onLogout}>Logout</button>}
        </nav>
      </header>

      {isBusy && <p className="loading">Processing request...</p>}
      {alert.text && <p className={`msg ${alert.type === "error" ? "msg-error" : "msg-success"}`}>{alert.text}</p>}

      {view === views.home && (
        <section className="card">
          <div className="section-head">
            <h2>Available Slots</h2>
            <span className="pill">{slots.length} slot(s)</span>
          </div>
          <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th><th>Date</th><th>Time</th><th>Capacity</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {slots.length === 0 && (
                <tr><td colSpan={5}>No slots available yet.</td></tr>
              )}
              {slots.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td><td>{s.date}</td><td>{s.time}</td><td>{s.capacity}</td>
                  <td>
                    {!user ? "Login first" : isAdmin ? "Admin view only" : (
                      <button disabled={isLoading(`book-${s.id}`)} onClick={() => onBook(s.id)}>
                        {isLoading(`book-${s.id}`) ? "Booking..." : "Book"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <div className="section-head" style={{ marginTop: 20 }}>
            <h2>Available Apartments</h2>
            <span className="pill">{apartments.length} apartment(s)</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Apartment</th><th>Location</th><th>Price/Night</th><th>Bedrooms</th><th>Max Guests</th><th>Book</th>
                </tr>
              </thead>
              <tbody>
                {apartments.length === 0 && (
                  <tr><td colSpan={6}>No apartments available yet.</td></tr>
                )}
                {apartments.map((a) => {
                  const form = apartmentForm[a.id] || { checkIn: "", checkOut: "", guests: 1 };
                  return (
                    <tr key={a.id}>
                      <td>{a.title}</td>
                      <td>{a.location}</td>
                      <td>${a.pricePerNight}</td>
                      <td>{a.bedrooms}</td>
                      <td>{a.maxGuests}</td>
                      <td>
                        {!user ? (
                          "Login first"
                        ) : isAdmin ? (
                          "Admin view only"
                        ) : (
                          <div style={{ display: "grid", gap: 6 }}>
                            <input
                              type="date"
                              value={form.checkIn}
                              onChange={(e) =>
                                setApartmentForm((prev) => ({
                                  ...prev,
                                  [a.id]: { ...form, checkIn: e.target.value },
                                }))
                              }
                            />
                            <input
                              type="date"
                              value={form.checkOut}
                              onChange={(e) =>
                                setApartmentForm((prev) => ({
                                  ...prev,
                                  [a.id]: { ...form, checkOut: e.target.value },
                                }))
                              }
                            />
                            <input
                              type="number"
                              min={1}
                              max={a.maxGuests}
                              value={form.guests}
                              onChange={(e) =>
                                setApartmentForm((prev) => ({
                                  ...prev,
                                  [a.id]: { ...form, guests: e.target.value },
                                }))
                              }
                            />
                            <button disabled={isLoading(`bookApartment-${a.id}`)} onClick={() => onBookApartment(a.id)}>
                              {isLoading(`bookApartment-${a.id}`) ? "Booking..." : "Book Apartment"}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {view === views.register && (
        <section className="card auth-card">
          <h2>Create your account</h2>
          <p className="auth-subtitle">Start as a user and book available slots in seconds.</p>
          <div className="auth-switch">
            <button className="ghost-btn" type="button" onClick={() => setView(views.register)}>Register</button>
            <button className="ghost-btn" type="button" onClick={() => setView(views.login)}>Login</button>
          </div>
          <form onSubmit={onRegister}>
            <input placeholder="Name" value={registerForm.name} onChange={(e) => { setRegisterForm({ ...registerForm, name: e.target.value }); setFieldErrors((p) => ({ ...p, registerName: "" })); }} required />
            {fieldErrors.registerName && <small className="field-error">{fieldErrors.registerName}</small>}
            <input placeholder="Email" type="email" value={registerForm.email} onChange={(e) => { setRegisterForm({ ...registerForm, email: e.target.value }); setFieldErrors((p) => ({ ...p, registerEmail: "" })); }} required />
            {fieldErrors.registerEmail && <small className="field-error">{fieldErrors.registerEmail}</small>}
            <input placeholder="Password" type="password" minLength={8} value={registerForm.password} onChange={(e) => { setRegisterForm({ ...registerForm, password: e.target.value }); setFieldErrors((p) => ({ ...p, registerPassword: "" })); }} required />
            {fieldErrors.registerPassword && <small className="field-error">{fieldErrors.registerPassword}</small>}
            <button type="submit" disabled={isLoading("register")}>{isLoading("register") ? "Creating..." : "Create Account"}</button>
          </form>
          <p className="auth-footnote">Already have an account? <button className="link-btn" type="button" onClick={() => setView(views.login)}>Login now</button></p>
        </section>
      )}

      {view === views.login && (
        <section className="card auth-card">
          <h2>Welcome back</h2>
          <p className="auth-subtitle">Sign in to access your dashboard and bookings.</p>
          <div className="auth-switch">
            <button className="ghost-btn" type="button" onClick={() => setView(views.register)}>Register</button>
            <button className="ghost-btn" type="button" onClick={() => setView(views.login)}>Login</button>
          </div>
          <form onSubmit={onLogin}>
            <input placeholder="Email" type="email" value={loginForm.email} onChange={(e) => { setLoginForm({ ...loginForm, email: e.target.value }); setFieldErrors((p) => ({ ...p, loginEmail: "" })); }} required />
            {fieldErrors.loginEmail && <small className="field-error">{fieldErrors.loginEmail}</small>}
            <input placeholder="Password" type="password" minLength={8} value={loginForm.password} onChange={(e) => { setLoginForm({ ...loginForm, password: e.target.value }); setFieldErrors((p) => ({ ...p, loginPassword: "" })); }} required />
            {fieldErrors.loginPassword && <small className="field-error">{fieldErrors.loginPassword}</small>}
            <button type="submit" disabled={isLoading("login")}>{isLoading("login") ? "Logging in..." : "Login"}</button>
          </form>
          <p className="auth-footnote">New here? <button className="link-btn" type="button" onClick={() => setView(views.register)}>Create account</button></p>
        </section>
      )}

      {view === views.dashboard && user && (
        <section className="card">
          <div className="section-head">
            <h2>Dashboard</h2>
            <span className="pill">{user.role.toUpperCase()}</span>
          </div>
          <p className="dashboard-welcome">Welcome {user.name}. Here is your live account summary.</p>
          <div className="stats">
            {isAdmin ? (
              <>
                <div className="stat">Users: {stats.usersCount ?? 0}</div>
                <div className="stat">Slots: {stats.slotsCount ?? 0}</div>
                <div className="stat">Active Bookings: {stats.activeBookings ?? 0}</div>
              </>
            ) : (
              <div className="stat">My Active Bookings: {stats.myBookings ?? 0}</div>
            )}
          </div>
          <div className="dashboard-actions">
            {isAdmin ? (
              <>
                <button onClick={() => setView(views.admin)}>Open Admin Center</button>
                <button onClick={() => { loadAuditLogs(); setView(views.audit); }}>View Audit Logs</button>
              </>
            ) : (
              <>
                <button onClick={() => setView(views.home)}>Browse Slots</button>
                <button onClick={() => setView(views.bookings)}>Manage My Bookings</button>
              </>
            )}
          </div>
        </section>
      )}

      {view === views.admin && isAdmin && (
        <section className="card">
          <div className="section-head">
            <h2>Admin Control Center</h2>
            <span className="pill">Manage Slots & Users</span>
          </div>
          <p className="dashboard-welcome">Create and maintain slots, review users, bookings, and system records.</p>
          <form onSubmit={onCreateSlot}>
            <input placeholder="YYYY-MM-DD" value={slotForm.date} onChange={(e) => { setSlotForm({ ...slotForm, date: e.target.value }); setFieldErrors((p) => ({ ...p, slotDate: "" })); }} required />
            {fieldErrors.slotDate && <small className="field-error">{fieldErrors.slotDate}</small>}
            <input placeholder="HH:MM" value={slotForm.time} onChange={(e) => { setSlotForm({ ...slotForm, time: e.target.value }); setFieldErrors((p) => ({ ...p, slotTime: "" })); }} required />
            {fieldErrors.slotTime && <small className="field-error">{fieldErrors.slotTime}</small>}
            <input type="number" min={1} max={50} value={slotForm.capacity} onChange={(e) => { setSlotForm({ ...slotForm, capacity: e.target.value }); setFieldErrors((p) => ({ ...p, slotCapacity: "" })); }} required />
            {fieldErrors.slotCapacity && <small className="field-error">{fieldErrors.slotCapacity}</small>}
            <button type="submit" disabled={isLoading("createSlot")}>{isLoading("createSlot") ? "Adding..." : "Add Slot"}</button>
          </form>
          <div className="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Date</th><th>Time</th><th>Capacity</th><th>Available</th><th>Action</th></tr></thead>
            <tbody>
              {slots.length === 0 && (
                <tr><td colSpan={6}>No slots found.</td></tr>
              )}
              {slots.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td><td>{s.date}</td><td>{s.time}</td><td>{s.capacity}</td>
                  <td>{s.isAvailable ? "Yes" : "No"}</td>
                  <td>
                    <button onClick={() => setSlotEdit({ id: s.id, date: s.date, time: s.time, capacity: s.capacity })}>Edit</button>{" "}
                    <button disabled={isLoading(`toggleSlot-${s.id}`)} onClick={() => onToggleAvailability(s.id, s.isAvailable)}>
                      {isLoading(`toggleSlot-${s.id}`) ? "Updating..." : s.isAvailable ? "Disable" : "Enable"}
                    </button>{" "}
                    <button disabled={isLoading(`deleteSlot-${s.id}`)} onClick={() => onDeleteSlot(s.id)}>
                      {isLoading(`deleteSlot-${s.id}`) ? "Deleting..." : "Delete"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <h3>Edit Slot</h3>
          <form onSubmit={onUpdateSlot}>
            <input placeholder="Slot ID" value={slotEdit.id} onChange={(e) => setSlotEdit({ ...slotEdit, id: e.target.value })} required />
            <input placeholder="YYYY-MM-DD" value={slotEdit.date} onChange={(e) => { setSlotEdit({ ...slotEdit, date: e.target.value }); setFieldErrors((p) => ({ ...p, slotEditDate: "" })); }} required />
            {fieldErrors.slotEditDate && <small className="field-error">{fieldErrors.slotEditDate}</small>}
            <input placeholder="HH:MM" value={slotEdit.time} onChange={(e) => { setSlotEdit({ ...slotEdit, time: e.target.value }); setFieldErrors((p) => ({ ...p, slotEditTime: "" })); }} required />
            {fieldErrors.slotEditTime && <small className="field-error">{fieldErrors.slotEditTime}</small>}
            <input type="number" min={1} max={50} value={slotEdit.capacity} onChange={(e) => { setSlotEdit({ ...slotEdit, capacity: e.target.value }); setFieldErrors((p) => ({ ...p, slotEditCapacity: "" })); }} required />
            {fieldErrors.slotEditCapacity && <small className="field-error">{fieldErrors.slotEditCapacity}</small>}
            <button type="submit" disabled={isLoading("updateSlot")}>{isLoading("updateSlot") ? "Updating..." : "Update Slot"}</button>
          </form>
          <h3>All Users</h3>
          <input
            placeholder="Search users by name/email"
            value={userSearch}
            onChange={(e) => {
              setUserSearch(e.target.value);
              setUsersPage(1);
            }}
          />
          <div className="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th></tr></thead>
            <tbody>
              {usersPaginated.data.length === 0 && (
                <tr><td colSpan={4}>No users match your search.</td></tr>
              )}
              {usersPaginated.data.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <div className="pager">
            <button disabled={usersPaginated.current <= 1} onClick={() => setUsersPage((p) => Math.max(1, p - 1))}>Prev</button>
            <span>Page {usersPaginated.current} / {usersPaginated.totalPages}</span>
            <button disabled={usersPaginated.current >= usersPaginated.totalPages} onClick={() => setUsersPage((p) => p + 1)}>Next</button>
          </div>
          <h3>All Bookings</h3>
          <div className="filters">
            <input
              placeholder="Search booking by id/name/email"
              value={bookingSearch}
              onChange={(e) => {
                setBookingSearch(e.target.value);
                setBookingsPage(1);
              }}
            />
            <select
              value={bookingStatusFilter}
              onChange={(e) => {
                setBookingStatusFilter(e.target.value);
                setBookingsPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="booked">Booked</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>User</th><th>Email</th><th>Date</th><th>Time</th><th>Status</th></tr></thead>
            <tbody>
              {bookingsPaginated.data.length === 0 && (
                <tr><td colSpan={6}>No bookings match filters.</td></tr>
              )}
              {bookingsPaginated.data.map((b) => (
                <tr key={b.id}>
                  <td>{b.id}</td><td>{b.userName}</td><td>{b.userEmail}</td><td>{b.date}</td><td>{b.time}</td><td>{b.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <div className="pager">
            <button disabled={bookingsPaginated.current <= 1} onClick={() => setBookingsPage((p) => Math.max(1, p - 1))}>Prev</button>
            <span>Page {bookingsPaginated.current} / {bookingsPaginated.totalPages}</span>
            <button disabled={bookingsPaginated.current >= bookingsPaginated.totalPages} onClick={() => setBookingsPage((p) => p + 1)}>Next</button>
          </div>
          <h3>All Apartment Bookings</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>User</th><th>Email</th><th>Apartment</th><th>Location</th><th>Check-In</th><th>Check-Out</th><th>Guests</th><th>Status</th></tr></thead>
              <tbody>
                {adminApartmentBookings.length === 0 && (
                  <tr><td colSpan={9}>No apartment bookings found.</td></tr>
                )}
                {adminApartmentBookings.map((b) => (
                  <tr key={b.id}>
                    <td>{b.id}</td>
                    <td>{b.userName}</td>
                    <td>{b.userEmail}</td>
                    <td>{b.title}</td>
                    <td>{b.location}</td>
                    <td>{b.checkIn}</td>
                    <td>{b.checkOut}</td>
                    <td>{b.guests}</td>
                    <td>{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {view === views.bookings && user && (
        <section className="card">
          <div className="section-head">
            <h2>My Bookings</h2>
            <span className="pill">{bookings.length + apartmentBookings.length} total</span>
          </div>
          <div className="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Date</th><th>Time</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {bookings.length === 0 && (
                <tr><td colSpan={5}>You have no bookings yet.</td></tr>
              )}
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td>{b.id}</td><td>{b.date}</td><td>{b.time}</td><td>{b.status}</td>
                  <td>{b.status === "booked" ? <button disabled={isLoading(`cancel-${b.id}`)} onClick={() => onCancel(b.id)}>{isLoading(`cancel-${b.id}`) ? "Cancelling..." : "Cancel"}</button> : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <h3>My Apartment Bookings</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Apartment</th><th>Location</th><th>Check-In</th><th>Check-Out</th><th>Guests</th><th>Status</th></tr></thead>
              <tbody>
                {apartmentBookings.length === 0 && (
                  <tr><td colSpan={7}>You have no apartment bookings yet.</td></tr>
                )}
                {apartmentBookings.map((b) => (
                  <tr key={b.id}>
                    <td>{b.id}</td>
                    <td>{b.title}</td>
                    <td>{b.location}</td>
                    <td>{b.checkIn}</td>
                    <td>{b.checkOut}</td>
                    <td>{b.guests}</td>
                    <td>{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {view === views.audit && isAdmin && (
        <section className="card">
          <div className="section-head">
            <h2>Audit Logs</h2>
            <span className="pill">Security Timeline</span>
          </div>
          <input
            placeholder="Search audit logs"
            value={auditSearch}
            onChange={(e) => {
              setAuditSearch(e.target.value);
              setAuditPage(1);
            }}
          />
          <div className="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Actor</th><th>Action</th><th>Entity</th><th>Entity ID</th><th>Details</th><th>At</th></tr></thead>
            <tbody>
              {auditPaginated.data.length === 0 && (
                <tr><td colSpan={7}>No audit logs found.</td></tr>
              )}
              {auditPaginated.data.map((l) => (
                <tr key={l.id}>
                  <td>{l.id}</td>
                  <td>{l.actorEmail || "-"}</td>
                  <td>{l.action}</td>
                  <td>{l.entity}</td>
                  <td>{l.entityId ?? "-"}</td>
                  <td>{l.details || "-"}</td>
                  <td>{l.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <div className="pager">
            <button disabled={auditPaginated.current <= 1} onClick={() => setAuditPage((p) => Math.max(1, p - 1))}>Prev</button>
            <span>Page {auditPaginated.current} / {auditPaginated.totalPages}</span>
            <button disabled={auditPaginated.current >= auditPaginated.totalPages} onClick={() => setAuditPage((p) => p + 1)}>Next</button>
          </div>
        </section>
      )}
    </div>
  );
}

export default App;
