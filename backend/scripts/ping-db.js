require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const { connectDB, getDbStatus } = require("../config/db");

connectDB().then(() => {
  const s = getDbStatus();
  console.log(s.ready ? "CONNECTED" : "FAILED", s.error?.message || "");
  process.exit(s.ready ? 0 : 1);
});
