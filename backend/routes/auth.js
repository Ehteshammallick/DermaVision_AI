// ─────────────────────────────────────────────────────────────
//  Auth Routes  –  signup, login (email or phone), Google, staff .env login
// ─────────────────────────────────────────────────────────────
const express = require("express");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const { getDbStatus } = require("../config/db");
const User = require("../models/User");

const router = express.Router();

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

/** API-facing role: staff = doctor, legacy user = patient */
function roleForClient(user) {
  const r = user.role;
  if (r === "admin" || r === "doctor") return "doctor";
  if (r === "user") return "patient";
  return r === "patient" ? "patient" : "doctor";
}

function userPayload(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email || null,
    phone: user.phone || null,
    role: roleForClient(user),
    age: user.age ?? null,
    gender: user.gender || null,
  };
}

async function findUserByIdentifier(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (s.includes("@")) {
    return User.findOne({ email: s.toLowerCase() });
  }
  const phone = User.normalizePhone(s);
  if (!phone) return null;
  return User.findOne({ phone });
}

function ensureDatabaseReady(res) {
  const db = getDbStatus();
  if (db.ready) return true;

  const detail = /whitelist/i.test(db.error?.message || "")
    ? " Add your current IP address to MongoDB Atlas Network Access, then retry."
    : "";

  res.status(503).json({
    error: `Database is unavailable.${detail}`,
  });
  return false;
}

// ── POST /api/auth/signup ─────────────────────────────────────
router.post("/signup", async (req, res) => {
  if (!ensureDatabaseReady(res)) return;
  const { name, email, phone, password, role, age, gender } = req.body;

  if (!name || !password) {
    return res.status(400).json({ error: "Please provide name and password." });
  }

  const emailNorm =
    email && String(email).trim() ? String(email).toLowerCase().trim() : undefined;
  let phoneNorm;
  if (phone && String(phone).trim()) {
    phoneNorm = User.normalizePhone(phone);
    if (!phoneNorm) {
      return res.status(400).json({ error: "Invalid phone number (use at least 10 digits)." });
    }
  }

  if (!emailNorm && !phoneNorm) {
    return res.status(400).json({ error: "Please provide an email or phone number." });
  }

  const requestedRole = role === "doctor" ? "doctor" : "patient";
  let parsedAge;
  let normalizedGender;
  if (requestedRole === "patient") {
    parsedAge = Number(age);
    if (!Number.isInteger(parsedAge) || parsedAge < 1 || parsedAge > 120) {
      return res
        .status(400)
        .json({ error: "Please enter a valid age between 1 and 120." });
    }
    const allowedGenders = ["male", "female", "other", "prefer_not_to_say"];
    normalizedGender = String(gender || "").trim().toLowerCase();
    if (!allowedGenders.includes(normalizedGender)) {
      return res.status(400).json({ error: "Please select a valid gender." });
    }
  }

  try {
    if (emailNorm) {
      const e = await User.findOne({ email: emailNorm });
      if (e) return res.status(409).json({ error: "Email already registered." });
    }
    if (phoneNorm) {
      const p = await User.findOne({ phone: phoneNorm });
      if (p) return res.status(409).json({ error: "Phone number already registered." });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: emailNorm || undefined,
      phone: phoneNorm || undefined,
      password,
      role: requestedRole,
      age: requestedRole === "patient" ? parsedAge : undefined,
      gender: requestedRole === "patient" ? normalizedGender : undefined,
    });

    res.status(201).json({
      message: "Account created successfully!",
      token: generateToken(user._id),
      user: userPayload(user),
    });
  } catch (err) {
    console.error("Signup error:", err.message);
    if (err.code === 11000) {
      return res.status(409).json({ error: "Email or phone already registered." });
    }
    if (err.name === "ValidationError") {
      const first = Object.values(err.errors || {})[0];
      return res.status(400).json({ error: first?.message || "Invalid signup data." });
    }
    res.status(500).json({ error: "Server error during signup." });
  }
});

// ── POST /api/auth/login ──────────────────────────────────────
router.post("/login", async (req, res) => {
  if (!ensureDatabaseReady(res)) return;
  const { identifier, email, password } = req.body;
  const idRaw = identifier || email;

  if (!idRaw || !password) {
    return res
      .status(400)
      .json({ error: "Please provide email or phone, and password." });
  }

  try {
    const user = await findUserByIdentifier(idRaw);
    if (!user) {
      return res.status(401).json({ error: "Invalid email/phone or password." });
    }
    if (user.googleId && !user.password) {
      return res.status(401).json({
        error: "This account uses Google sign-in. Use Continue with Google.",
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email/phone or password." });
    }

    res.json({
      message: "Login successful!",
      token: generateToken(user._id),
      user: userPayload(user),
    });
  } catch (err) {
    console.error("Login error:", err.message);
    res.status(500).json({ error: "Server error during login." });
  }
});

// ── POST /api/auth/google ─────────────────────────────────────
router.post("/google", async (req, res) => {
  if (!ensureDatabaseReady(res)) return;
  const { credential, role: roleHint } = req.body;
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!credential) {
    return res.status(400).json({ error: "Missing Google credential." });
  }
  if (!clientId) {
    return res.status(503).json({
      error: "Google sign-in is not configured. Set GOOGLE_CLIENT_ID in the server .env file.",
    });
  }

  try {
    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    const payload = ticket.getPayload();
    const sub = payload.sub;
    const email = payload.email?.toLowerCase();
    const emailVerified = payload.email_verified;
    const name = payload.name || payload.given_name || "User";

    if (!email) {
      return res.status(400).json({ error: "Google did not return an email for this account." });
    }
    if (!emailVerified) {
      return res.status(400).json({ error: "Google account email is not verified." });
    }

    const wantsDoctor = roleHint === "doctor";
    const newRole = wantsDoctor ? "doctor" : "patient";

    let user = await User.findOne({ googleId: sub });
    if (!user) {
      user = await User.findOne({ email });
      if (user) {
        if (!user.googleId) {
          user.googleId = sub;
          await user.save();
        }
      } else {
        user = await User.create({
          name,
          email,
          googleId: sub,
          role: newRole,
        });
      }
    }

    res.json({
      message: "Login successful!",
      token: generateToken(user._id),
      user: userPayload(user),
    });
  } catch (err) {
    console.error("Google auth error:", err.message);
    res.status(401).json({ error: "Google sign-in failed. Try again." });
  }
});

// ── POST /api/auth/admin-login ────────────────────────────────
// Staff bootstrap from .env (legacy name kept for API compatibility)
router.post("/admin-login", async (req, res) => {
  if (!ensureDatabaseReady(res)) return;
  const { email, password } = req.body;
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  const adminPass = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    return res.status(400).json({ error: "Please provide email and password." });
  }
  if (!adminEmail || !adminPass) {
    return res.status(503).json({
      error: "Staff login is not configured. Set ADMIN_EMAIL and ADMIN_PASSWORD in the server .env file.",
    });
  }

  if (email.toLowerCase().trim() !== adminEmail || password !== adminPass) {
    return res.status(401).json({ error: "Invalid staff email or password." });
  }

  try {
    let user = await User.findOne({ email: adminEmail });
    if (!user) {
      user = await User.create({
        name: "Staff (env)",
        email: adminEmail,
        password: adminPass,
        role: "doctor",
      });
    } else if (!["doctor", "admin"].includes(user.role)) {
      return res.status(403).json({
        error: "This email is already registered as a patient account. Use standard login.",
      });
    } else {
      const isMatch = await user.matchPassword(password);
      if (!isMatch) {
        return res.status(401).json({
          error: "Stored password does not match .env. Update the user or .env.",
        });
      }
    }

    if (user.role === "admin") {
      user.role = "doctor";
      await user.save();
    }

    res.json({
      message: "Staff login successful!",
      token: generateToken(user._id),
      user: userPayload(user),
    });
  } catch (err) {
    console.error("Staff login error:", err.message);
    res.status(500).json({ error: "Server error during staff login." });
  }
});

module.exports = router;
