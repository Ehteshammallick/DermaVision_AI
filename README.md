# DermaVision AI 🔬
**AI-powered skin lesion analysis with full-stack web application**

Built with: React · Node.js/Express · MongoDB · Python/Flask · Swin Transformer

---

## Project Structure

```
dermavision/
│
├── app.py                  ← Python ML server (Flask, port 5000)
├── model.py                ← Swin Transformer + 8× TTA inference
├── swin_checkpoint.pt      ← Your trained model weights  ⚠ keep in root
├── requirements_ml.txt     ← Python dependencies
│
├── backend/                ← Node.js + Express API (port 4000)
│   ├── server.js
│   ├── .env.example        ← Copy to .env and fill in values
│   ├── config/db.js
│   ├── models/
│   │   ├── User.js         ← MongoDB: users collection
│   │   └── Prediction.js   ← MongoDB: predictions collection
│   ├── middleware/
│   │   ├── authMiddleware.js    ← JWT protect
│   │   └── uploadMiddleware.js  ← Multer config
│   ├── routes/
│   │   ├── auth.js         ← POST /api/auth/signup, /api/auth/login
│   │   ├── upload.js       ← POST /api/upload
│   │   ├── predict.js      ← POST /api/predict
│   │   └── history.js      ← GET /api/history, DELETE /api/history/:id
│   └── uploads/            ← Uploaded images stored here (auto-created)
│
└── frontend/               ← React app (port 3000)
    ├── public/index.html
    └── src/
        ├── App.js
        ├── index.js / index.css
        ├── context/AuthContext.js
        ├── utils/api.js
        └── pages/
            ├── Login.js / Auth.css
            ├── Signup.js
            └── Dashboard.js / Dashboard.css
```

---

## Prerequisites

- **Node.js** v18+ and npm
- **Python** 3.9+
- **MongoDB** running locally on port 27017 (or MongoDB Atlas URI)

---

## Setup & Run (3 terminals)

### Terminal 1 — Python ML Server

```bash
# From the project root (dermavision/)
pip install -r requirements_ml.txt

# Make sure swin_checkpoint.pt is in the same folder as model.py
python app.py
# → Running on http://localhost:5000
```

### Terminal 2 — Node.js Backend

```bash
cd backend

# 1. Copy environment file and fill in your values
cp .env.example .env
# Edit .env:
#   MONGO_URI=mongodb://localhost:27017/dermavision
#   JWT_SECRET=pick_a_long_random_string
#   ML_API_URL=http://localhost:5000/predict

# 2. Install dependencies
npm install

# 3. Start server
npm run dev        # uses nodemon (auto-restart)
# OR
npm start          # plain node

# → Running on http://localhost:4000
```

### Terminal 3 — React Frontend

```bash
cd frontend

npm install
npm start

# → Opens http://localhost:3000
```

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/signup` | ✗ | Register new user |
| POST | `/api/auth/login` | ✗ | Login, receive JWT |
| POST | `/api/upload` | ✓ | Upload image only |
| POST | `/api/predict` | ✓ | Upload + run AI analysis |
| GET | `/api/history` | ✓ | Fetch user's history |
| DELETE | `/api/history/:id` | ✓ | Delete a prediction |

All protected routes require `Authorization: Bearer <token>` header.

---

## MongoDB Collections

**users**
```json
{
  "_id": "ObjectId",
  "name": "Dr. Jane Smith",
  "email": "jane@example.com",
  "password": "<bcrypt hash>",
  "createdAt": "ISODate",
  "updatedAt": "ISODate"
}
```

**predictions**
```json
{
  "_id": "ObjectId",
  "userId": "ObjectId (ref: User)",
  "imagePath": "/uploads/skin-1712345678-123.jpg",
  "imageOriginalName": "lesion.jpg",
  "predictedClass": "Melanoma",
  "confidence": 91.34,
  "allProbabilities": { "Melanoma": 91.34, "Nevus": 6.12, ... },
  "isMalignant": true,
  "createdAt": "ISODate"
}
```

---

## Architecture

```
Browser (React :3000)
        │  REST + JWT
        ▼
Node/Express (:4000)
  ├── Auth (signup/login) → MongoDB
  ├── Upload → /uploads/
  └── Predict → multipart forward
                    │
                    ▼
           Flask ML Server (:5000)
                model.py + swin_checkpoint.pt
                    │ JSON result
                    ▼
         Node saves to MongoDB → returns to React
```

---

## Disclaimer

This tool is for **educational and research purposes only**.  
Do not use AI predictions as a substitute for professional medical diagnosis.  
Always consult a qualified dermatologist for skin concerns.
