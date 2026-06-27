// ─────────────────────────────────────────────────────────────
//  User Model  –  patients & doctors (staff), local + Google + phone
// ─────────────────────────────────────────────────────────────
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

function normalizePhone(input) {
  if (!input || typeof input !== "string") return null;
  const digits = input.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      unique: true,
      sparse: true,
    },
    phone: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    password: {
      type: String,
      minlength: 6,
      select: true,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    role: {
      type: String,
      enum: ["patient", "doctor", "user", "admin"],
      default: "patient",
    },
    age: {
      type: Number,
      min: 1,
      max: 120,
    },
    gender: {
      type: String,
      enum: ["male", "female", "other", "prefer_not_to_say"],
    },
  },
  { timestamps: true }
);

userSchema.pre("validate", function (next) {
  if (this.phone) {
    const n = normalizePhone(this.phone);
    if (!n) {
      this.invalidate("phone", "Enter a valid phone number (at least 10 digits).");
      return next();
    }
    this.phone = n;
  }
  if (!this.googleId) {
    if (!this.email && !this.phone) {
      this.invalidate("email", "Provide an email or phone number.");
    }
    if (!this.password || this.password.length < 6) {
      this.invalidate("password", "Password must be at least 6 characters.");
    }
  }
  const isPatient = ["patient", "user"].includes(this.role);
  const requiresPatientProfile = isPatient && !this.googleId;
  if (requiresPatientProfile) {
    if (!Number.isInteger(this.age) || this.age < 1 || this.age > 120) {
      this.invalidate("age", "Please enter a valid age between 1 and 120.");
    }
    if (!this.gender) {
      this.invalidate("gender", "Please select a gender.");
    }
  }
  next();
});

userSchema.pre("save", async function (next) {
  if (!this.isModified("password") || !this.password) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.statics.normalizePhone = normalizePhone;

module.exports = mongoose.model("User", userSchema);
