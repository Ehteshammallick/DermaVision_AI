const dns = require("dns");
const https = require("https");
const mongoose = require("mongoose");
const User = require("../models/User");
let lastDbError = null;

function fetchPublicIp() {
  return new Promise((resolve) => {
    https
      .get("https://api.ipify.org", { timeout: 5000 }, (res) => {
        let body = "";
        res.on("data", (c) => (body += c));
        res.on("end", () => resolve(body.trim() || null));
      })
      .on("error", () => resolve(null))
      .on("timeout", function () {
        this.destroy();
        resolve(null);
      });
  });
}

// Windows often blocks SRV lookups on the system resolver; use public DNS for Atlas.
if (process.platform === "win32") {
  dns.setServers(["1.1.1.1", "8.8.8.8"]);
}

async function expandMongoSrvUri(uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb+srv:") return uri;

  const hostname = parsed.hostname;
  const resolver = new dns.promises.Resolver();

  resolver.setServers(["1.1.1.1", "8.8.8.8"]);

  const srvRecords = await resolver.resolveSrv(`_mongodb._tcp.${hostname}`);
  if (!srvRecords.length) {
    throw new Error(`No SRV records found for ${hostname}`);
  }

  let txtParams = new URLSearchParams();
  try {
    const txtRecords = await resolver.resolveTxt(hostname);
    for (const record of txtRecords) {
      const flattened = record.join("");
      const params = new URLSearchParams(flattened);
      for (const [key, value] of params.entries()) {
        if (!txtParams.has(key)) txtParams.set(key, value);
      }
    }
  } catch (err) {
    if (err.code !== "ENODATA" && err.code !== "ENOTFOUND") {
      throw err;
    }
  }

  const mergedParams = new URLSearchParams(txtParams);
  for (const [key, value] of parsed.searchParams.entries()) {
    mergedParams.set(key, value);
  }
  if (!mergedParams.has("tls") && !mergedParams.has("ssl")) {
    mergedParams.set("tls", "true");
  }

  const credentials = parsed.username
    ? `${encodeURIComponent(parsed.username)}:${encodeURIComponent(parsed.password)}@`
    : "";
  const hosts = srvRecords
    .map((record) => `${record.name}:${record.port}`)
    .sort()
    .join(",");
  const databasePath = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "";
  const query = mergedParams.toString();

  return `mongodb://${credentials}${hosts}${databasePath}${query ? `?${query}` : ""}`;
}

async function seedAdminIfConfigured() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  const pass = process.env.ADMIN_PASSWORD;
  if (!email || !pass) return;
  const existing = await User.findOne({ email });
  if (existing) return;
  await User.create({
    name: "Staff (env)",
    email,
    password: pass,
    role: "doctor",
  });
  console.log("[OK] Staff user created from ADMIN_EMAIL in .env");
}

function resolveMongoUri() {
  const user = process.env.MONGO_USER?.trim();
  const password = process.env.MONGO_PASSWORD?.trim();
  const host = process.env.MONGO_HOST?.trim();
  const dbName = (process.env.MONGO_DBNAME || process.env.MONGO_DB || "dermavision").replace(/^\//, "");
  const appName = (process.env.MONGO_APP_NAME || "ehtasham").trim();

  if (user && password && host) {
    const u = encodeURIComponent(user);
    const p = encodeURIComponent(password);
    return `mongodb+srv://${u}:${p}@${host}/${dbName}?retryWrites=true&w=majority&appName=${encodeURIComponent(appName)}`;
  }

  return process.env.MONGODB_URI || process.env.MONGO_URI || null;
}

const MONGO_CONNECT_OPTIONS = {
  serverSelectionTimeoutMS: 15000,
};

function isSrvDnsError(err) {
  const msg = String(err?.message || "");
  return /(querysrv|ECONNREFUSED|ENOTFOUND|srv|dns)/i.test(msg);
}

function isLikelyNetworkBlock(err) {
  const msg = String(err?.message || "");
  return (
    /whitelist|IP that isn't|tlsv1 alert internal error|SSL alert number 80/i.test(msg) ||
    /Could not connect to any servers/i.test(msg)
  );
}

async function connectWithUri(uri) {
  return mongoose.connect(uri, MONGO_CONNECT_OPTIONS);
}

const connectDB = async () => {
  try {
    const uri = resolveMongoUri();
    if (!uri) {
      throw new Error(
        "Missing MongoDB URI: set MONGO_USER, MONGO_PASSWORD, MONGO_HOST (and optional MONGO_DB), or MONGODB_URI / MONGO_URI"
      );
    }
    lastDbError = null;
    let conn;

    try {
      conn = await connectWithUri(uri);
    } catch (err) {
      if (!uri.startsWith("mongodb+srv://") || !isSrvDnsError(err)) throw err;
      console.warn("[WARN] mongodb+srv lookup failed; retrying with expanded Atlas hosts");
      const fallbackUri = await expandMongoSrvUri(uri);
      conn = await connectWithUri(fallbackUri);
    }

    console.log(` MongoDB connected: ${conn.connection.host}`);
    await seedAdminIfConfigured();
  } catch (err) {
    lastDbError = err;
    console.error("MongoDB connection failed:", err.message);
    if (/bad auth|authentication failed/i.test(String(err.message))) {
      console.error(
        "[Hint] Set MONGO_USER, MONGO_PASSWORD, MONGO_HOST to match Atlas → Database Access (or fix MONGODB_URI / MONGO_URI). Password must match the DB user exactly; URL-encode special chars if you use a full URI string."
      );
    } else if (isLikelyNetworkBlock(err)) {
      const ip = await fetchPublicIp();
      console.error(
        ip
          ? `[Hint] Atlas → Network Access → Add IP Address → ${ip}/32 (your PC's public IP right now). You already have 47.15.152.50 — add this one too if different. Or use 0.0.0.0/0 for dev.`
          : "[Hint] Atlas → Network Access: add your current public IP (or 0.0.0.0/0 for local dev)."
      );
    }
  }
};

function getDbStatus() {
  return {
    ready: mongoose.connection.readyState === 1,
    error: lastDbError,
  };
}

module.exports = { connectDB, getDbStatus };
