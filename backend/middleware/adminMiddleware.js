// ─────────────────────────────────────────────────────────────
//  Admin/Doctor middleware – restricts routes to staff users
// ─────────────────────────────────────────────────────────────
const requireStaff = (req, res, next) => {
  const role = req.user?.role;
  if (role === "doctor" || role === "admin") return next();
  return res.status(403).json({ error: "Forbidden. Staff access only." });
};

module.exports = { requireStaff };

