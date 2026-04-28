const baseUrl = process.env.BASE_URL || "http://localhost:4000";

const cookieJar = {};

function saveCookies(headers) {
  const setCookie = headers.getSetCookie ? headers.getSetCookie() : headers.get("set-cookie") ? [headers.get("set-cookie")] : [];
  for (const cookie of setCookie) {
    const first = cookie.split(";")[0];
    const [name, value] = first.split("=");
    if (name && value) cookieJar[name.trim()] = value.trim();
  }
}

function cookieHeader() {
  return Object.entries(cookieJar)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

async function request(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  const cookie = cookieHeader();
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  saveCookies(res.headers);
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    throw new Error(`${path} failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

async function run() {
  const unique = Date.now();
  const adminEmail = `admin${unique}@test.com`;
  const userEmail = `user${unique}@test.com`;

  const csrf1 = await request("/api/csrf-token");
  await request("/api/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Admin Smoke",
      email: adminEmail,
      password: "password123",
      role: "admin",
      _csrf: csrf1.csrfToken,
    }),
  });

  const csrf2 = await request("/api/csrf-token");
  await request("/api/login", {
    method: "POST",
    body: JSON.stringify({
      email: adminEmail,
      password: "password123",
      _csrf: csrf2.csrfToken,
    }),
  });

  const csrf3 = await request("/api/csrf-token");
  const slot = await request("/api/admin/slots", {
    method: "POST",
    body: JSON.stringify({
      date: "2026-06-01",
      time: "10:30",
      capacity: 2,
      _csrf: csrf3.csrfToken,
    }),
  });

  const csrf4 = await request("/api/csrf-token");
  await request("/api/logout", { method: "POST", body: JSON.stringify({ _csrf: csrf4.csrfToken }) });

  const csrf5 = await request("/api/csrf-token");
  await request("/api/register", {
    method: "POST",
    body: JSON.stringify({
      name: "User Smoke",
      email: userEmail,
      password: "password123",
      role: "user",
      _csrf: csrf5.csrfToken,
    }),
  });

  const csrf6 = await request("/api/csrf-token");
  await request("/api/login", {
    method: "POST",
    body: JSON.stringify({
      email: userEmail,
      password: "password123",
      _csrf: csrf6.csrfToken,
    }),
  });

  const csrf7 = await request("/api/csrf-token");
  await request("/api/bookings", {
    method: "POST",
    body: JSON.stringify({ slotId: slot.id, _csrf: csrf7.csrfToken }),
  });

  const bookings = await request("/api/bookings");
  const bookingId = bookings.bookings[0]?.id;

  const csrf8 = await request("/api/csrf-token");
  await request(`/api/bookings/${bookingId}/cancel`, {
    method: "POST",
    body: JSON.stringify({ _csrf: csrf8.csrfToken }),
  });

  console.log("API smoke test passed.");
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
