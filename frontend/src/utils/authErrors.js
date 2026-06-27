// ─────────────────────────────────────────────────────────────
//  Human-readable messages for axios / API failures
// ─────────────────────────────────────────────────────────────
export function getApiErrorMessage(err, fallback = "Something went wrong.") {
  const data = err.response?.data;
  if (typeof data?.error === "string") return data.error;
  if (typeof data?.message === "string") return data.message;
  if (err.code === "ERR_NETWORK" || err.message === "Network Error") {
    return "Cannot reach the server. Start the backend on port 4000 and try again.";
  }
  if (err.message) return err.message;
  return fallback;
}
