// ─────────────────────────────────────────────────────────────
//  API util  –  centralised axios instance with auth header
// ─────────────────────────────────────────────────────────────
import axios from "axios";

// In dev, CRA "proxy" in package.json forwards /api → http://localhost:4000
// Set REACT_APP_API_URL (e.g. http://localhost:4000/api) if you prefer a full URL.
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "/api",
});

// Attach JWT automatically if stored
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("dv_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Auth ──────────────────────────────────────────────────────
export const signup = (payload) => api.post("/auth/signup", payload);

/** @param identifier email or phone */
export const login = (identifier, password) =>
  api.post("/auth/login", { identifier, password });

export const googleAuth = (credential, role) =>
  api.post("/auth/google", { credential, role });

export const adminLogin = (email, password) =>
  api.post("/auth/admin-login", { email, password });

// ── Predict (upload + analyse in one call) ────────────────────
export const predict = (imageFile) => {
  const form = new FormData();
  form.append("image", imageFile);
  return api.post("/predict", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// ── History ───────────────────────────────────────────────────
export const getHistory = () => api.get("/history");

export const deletePrediction = (id) => api.delete(`/history/${id}`);

export const downloadReportPdf = async (id) => {
  const response = await api.get(`/history/${id}/report.pdf`, {
    responseType: "blob",
  });
  return response.data;
};

export const updateDoctorNotes = (id, doctorNotes) =>
  api.patch(`/history/${id}/notes`, { doctorNotes });

export const getNotifications = () => api.get("/notifications");
export const markNotificationRead = (id) => api.patch(`/notifications/${id}/read`);

export default api;
