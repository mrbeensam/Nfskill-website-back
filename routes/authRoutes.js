
const express = require("express");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");

const router = express.Router();

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password, adminCode } = req.body;

    if (!email || !password || !adminCode) {
      return res.status(400).json({
        message: "Email, password and admin code are required.",
      });
    }

    const admin = await Admin.findOne({
      email: email.toLowerCase().trim(),
    });

    if (!admin) {
      return res.status(401).json({
        message: "Invalid credentials.",
      });
    }

    if (!admin.adminCode) {
      return res.status(401).json({
        message: "Admin security setup is incomplete. Contact administrator.",
      });
    }

    const isPasswordMatch = await admin.matchPassword(password);
    const isCodeMatch = await admin.matchAdminCode(adminCode.trim());

    if (!isPasswordMatch || !isCodeMatch) {
      return res.status(401).json({
        message: "Invalid credentials.",
      });
    }

    const token = jwt.sign(
      { id: admin._id, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.json({
      message: "Login successful",
      token,
      admin: {
        id: admin._id,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (error) {
    console.error("Admin Login Error:", error);

    return res.status(500).json({
      message: "Server error during admin login.",
    });
  }
});

module.exports = router;
