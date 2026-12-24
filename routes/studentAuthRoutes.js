
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const mongoose = require("mongoose");

const Student = require("../models/Student");
const { protectAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

// Generate unique username
const generateUsername = async (name) => {
  const cleanName = name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 12) || "student";

  let username;
  let exists = true;

  while (exists) {
    const randomNumber = crypto.randomInt(1000, 10000);
    username = `nfs_${cleanName}${randomNumber}`;
    exists = await Student.findOne({ username });
  }

  return username;
};

// Generate temporary password
const generatePassword = () => {
  return crypto.randomBytes(12).toString("base64url");
};

// ADMIN: Create Student Account
// POST /api/student-auth/admin/create
router.post("/admin/create", protectAdmin, async (req, res) => {
  try {
    const { name, email, course, batch } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Student name is required.",
      });
    }

    const username = await generateUsername(name);
    const temporaryPassword = generatePassword();
    const hashedPassword = await bcrypt.hash(temporaryPassword, 10);

    const student = await Student.create({
      name: name.trim(),
      email: email?.trim().toLowerCase() || null,
      username,
      password: hashedPassword,
      course: course || "Not Assigned",
      batch: batch || "TBA",
      status: "Active",
      mustChangePassword: true,
    });

    res.status(201).json({
      message: "Student account created successfully.",
      credentials: {
        studentId: student._id,
        name: student.name,
        username: student.username,
        temporaryPassword,
      },
      student: {
        id: student._id,
        name: student.name,
        email: student.email,
        username: student.username,
        course: student.course,
        batch: student.batch,
        status: student.status,
      },
    });
  } catch (error) {
    console.error("Student creation error:", error);

    res.status(500).json({
      message: "Failed to create student account.",
    });
  }
});

// ADMIN: Get All Students
// GET /api/student-auth/admin/students
router.get("/admin/students", protectAdmin, async (req, res) => {
  try {
    const students = await Student.find()
      .select("-password")
      .sort({ createdAt: -1 });

    res.json({
      message: "Students fetched successfully.",
      total: students.length,
      students,
    });
  } catch (error) {
    console.error("Get students error:", error);

    res.status(500).json({
      message: "Failed to fetch students.",
    });
  }
});

// ADMIN: Update Student Details
// PUT /api/student-auth/admin/students/:id
router.put("/admin/students/:id", protectAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, course, batch } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    const student = await Student.findById(id);

    if (!student) {
      return res.status(404).json({
        message: "Student not found.",
      });
    }

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({
          message: "Student name cannot be empty.",
        });
      }
      student.name = name.trim();
    }

    if (email !== undefined) {
      student.email = email?.trim().toLowerCase() || null;
    }

    if (course !== undefined) {
      student.course = course.trim() || "Not Assigned";
    }

    if (batch !== undefined) {
      student.batch = batch.trim() || "TBA";
    }

    await student.save();

    res.json({
      message: "Student updated successfully.",
      student: {
        id: student._id,
        name: student.name,
        email: student.email,
        username: student.username,
        course: student.course,
        batch: student.batch,
        status: student.status,
      },
    });
  } catch (error) {
    console.error("Update student error:", error);

    res.status(500).json({
      message: "Failed to update student.",
    });
  }
});

// ADMIN: Activate / Deactivate Student
// PATCH /api/student-auth/admin/students/:id/status
router.patch(
  "/admin/students/:id/status",
  protectAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          message: "Invalid student ID.",
        });
      }

      if (!["Active", "Inactive"].includes(status)) {
        return res.status(400).json({
          message: "Status must be Active or Inactive.",
        });
      }

      const student = await Student.findByIdAndUpdate(
        id,
        { status },
        { new: true, runValidators: true }
      ).select("-password");

      if (!student) {
        return res.status(404).json({
          message: "Student not found.",
        });
      }

      res.json({
        message: `Student ${status.toLowerCase()} successfully.`,
        student,
      });
    } catch (error) {
      console.error("Student status error:", error);

      res.status(500).json({
        message: "Failed to update student status.",
      });
    }
  }
);

// ADMIN: Delete Student
// DELETE /api/student-auth/admin/students/:id
router.delete("/admin/students/:id", protectAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    const student = await Student.findByIdAndDelete(id);

    if (!student) {
      return res.status(404).json({
        message: "Student not found.",
      });
    }

    res.json({
      message: "Student deleted successfully.",
      studentId: student._id,
    });
  } catch (error) {
    console.error("Delete student error:", error);

    res.status(500).json({
      message: "Failed to delete student.",
    });
  }
});

// STUDENT: Login
// POST /api/student-auth/login
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        message: "Please enter username and password.",
      });
    }

    const student = await Student.findOne({
      username: username.trim().toLowerCase(),
    });

    if (!student) {
      return res.status(401).json({
        message: "Invalid username or password.",
      });
    }

    if (student.status !== "Active") {
      return res.status(403).json({
        message: "Your account is inactive. Please contact the institute.",
      });
    }

    const isMatch = await bcrypt.compare(password, student.password);

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid username or password.",
      });
    }

    const token = jwt.sign(
      {
        id: student._id,
        role: "student",
        username: student.username,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login successful.",
      token,
      student: {
        id: student._id,
        name: student.name,
        username: student.username,
        email: student.email,
        course: student.course,
        batch: student.batch,
        status: student.status,
        mustChangePassword: student.mustChangePassword,
      },
    });
  } catch (error) {
    console.error("Student login error:", error);

    res.status(500).json({
      message: "Server error during login.",
    });
  }
});

module.exports = router;
