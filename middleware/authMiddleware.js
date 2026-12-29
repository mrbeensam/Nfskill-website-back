
const jwt = require("jsonwebtoken");
const Student = require("../models/Student");

// Admin Authentication
const protectAdmin = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Unauthorized: Admin token missing.",
    });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "admin") {
      return res.status(403).json({
        message: "Access denied. Admin privileges required.",
      });
    }

    req.admin = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Unauthorized: Invalid or expired token.",
    });
  }
};

// Student Authentication
const protectStudent = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Unauthorized: Student token missing.",
    });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "student" || !decoded.id) {
      return res.status(403).json({
        message: "Access denied. Student account required.",
      });
    }

    const student = await Student.findById(decoded.id).select("-password");

    if (!student) {
      return res.status(404).json({
        message: "Student account not found.",
      });
    }

    if (student.status !== "Active") {
      return res.status(403).json({
        message: "Your student account is inactive.",
      });
    }

    req.student = student;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Unauthorized: Invalid or expired token.",
    });
  }
};

module.exports = {
  protectAdmin,
  protectStudent,
};
