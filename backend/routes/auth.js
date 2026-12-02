const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

function issueToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, mobile, password, role } = req.body;
    if (!name || !email || !password || !["ASHA", "Sakhi"].includes(role)) {
      return res.status(400).json({ message: "Name, email, password, and role are required" });
    }
    if (password.length < 8) return res.status(400).json({ message: "Password must be at least 8 characters" });
    if (await User.findOne({ email: email.toLowerCase().trim() })) {
      return res.status(409).json({ message: "An account already exists for this email" });
    }
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      mobile,
      role,
      passwordHash: await bcrypt.hash(password, 12),
    });
    res.status(201).json({ token: issueToken(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { next(error); }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password, role } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });
    if (role && !["ASHA", "Sakhi"].includes(role)) {
      return res.status(400).json({ message: "Invalid account role" });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (role && user.role !== role) {
      return res.status(403).json({
        message: "This account was created for a different role. Use its registered role, or create a separate account for this role.",
      });
    }
    res.json({ token: issueToken(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { next(error); }
});

router.get("/me", authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ id: user._id, name: user.name, email: user.email, role: user.role });
  } catch (error) { next(error); }
});

module.exports = router;
