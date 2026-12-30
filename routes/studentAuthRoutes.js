
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const mongoose = require("mongoose");

const Student = require("../models/Student");

const {
  protectAdmin,
  protectStudent,
} = require("../middleware/authMiddleware");

const router = express.Router();

// ========================================
// GENERATE UNIQUE STUDENT USERNAME
// ========================================
const generateUsername = async (name) => {
  const baseName =
    name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "student";

  let username;
  let exists = true;

  while (exists) {
    const randomNumber = Math.floor(1000 + Math.random() * 9000);
    username = `nfs_${baseName}_${randomNumber}`;

    exists = await Student.findOne({ username });
  }

  return username;
};

// ========================================
// GENERATE TEMPORARY PASSWORD
// ========================================
const generatePassword = () => {
  return crypto.randomBytes(12).toString("base64url");
};

// ========================================
// ADMIN: CREATE STUDENT
// ========================================
router.post("/admin/create", protectAdmin, async (req, res) => {
  try {
    const { name, email, course, batch } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Student name is required.",
      });
    }

    if (!course || !course.trim()) {
      return res.status(400).json({
        message: "Please select a course.",
      });
    }

    if (!batch || !batch.trim()) {
      return res.status(400).json({
        message: "Batch is required.",
      });
    }

    const username = await generateUsername(name.trim());
    const temporaryPassword = generatePassword();

    const hashedPassword = await bcrypt.hash(temporaryPassword, 12);

    const student = await Student.create({
      name: name.trim(),
      email: email?.trim() || null,
      username,
      password: hashedPassword,
      course: course.trim(),
      batch: batch.trim(),
      status: "Active",
      mustChangePassword: true,
    });

    return res.status(201).json({
      message: "Student account created successfully.",
      credentials: {
        name: student.name,
        username: student.username,
        temporaryPassword,
      },
      student: {
        id: student._id,
        name: student.name,
        username: student.username,
        email: student.email,
        course: student.course,
        batch: student.batch,
        status: student.status,
      },
    });
  } catch (error) {
    console.error("Create Student Error:", error);

    return res.status(500).json({
      message: "Unable to create student account.",
    });
  }
});

// ========================================
// ADMIN: GET ALL STUDENTS
// ========================================
router.get("/admin/students", protectAdmin, async (req, res) => {
  try {
    const students = await Student.find()
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      students,
    });
  } catch (error) {
    console.error("Fetch Students Error:", error);

    return res.status(500).json({
      message: "Unable to fetch students.",
    });
  }
});

// ========================================
// ADMIN: UPDATE STUDENT
// ========================================
router.put("/admin/students/:id", protectAdmin, async (req, res) => {
  try {
    const { name, email, course, batch } = req.body;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid student ID.",
      });
    }

    if (!name?.trim() || !course?.trim() || !batch?.trim()) {
      return res.status(400).json({
        message: "Name, course and batch are required.",
      });
    }

    const student = await Student.findByIdAndUpdate(
      id,
      {
        name: name.trim(),
        email: email?.trim() || null,
        course: course.trim(),
        batch: batch.trim(),
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select("-password");

    if (!student) {
      return res.status(404).json({
        message: "Student not found.",
      });
    }

    return res.status(200).json({
      message: "Student updated successfully.",
      student,
    });
  } catch (error) {
    console.error("Update Student Error:", error);

    return res.status(500).json({
      message: "Unable to update student.",
    });
  }
});

// ========================================
// ADMIN: ACTIVATE / DEACTIVATE STUDENT
// ========================================
router.patch(
  "/admin/students/:id/status",
  protectAdmin,
  async (req, res) => {
    try {
      const { status } = req.body;
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          message: "Invalid student ID.",
        });
      }

      if (!["Active", "Inactive"].includes(status)) {
        return res.status(400).json({
          message: "Invalid student status.",
        });
      }

      const student = await Student.findByIdAndUpdate(
        id,
        { status },
        { returnDocument: "after", runValidators: true }
      ).select("-password");

      if (!student) {
        return res.status(404).json({
          message: "Student not found.",
        });
      }

      return res.status(200).json({
        message: `Student ${status.toLowerCase()} successfully.`,
        student,
      });
    } catch (error) {
      console.error("Student Status Error:", error);

      return res.status(500).json({
        message: "Unable to update student status.",
      });
    }
  }
);

// ========================================
// ADMIN: DELETE STUDENT
// ========================================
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

    return res.status(200).json({
      message: "Student deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Student Error:", error);

    return res.status(500).json({
      message: "Unable to delete student.",
    });
  }
});

// ========================================
// STUDENT: LOGIN
// ========================================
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
        message: "Your student account is inactive.",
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

    return res.status(200).json({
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
    console.error("Student Login Error:", error);

    return res.status(500).json({
      message: "Unable to login. Please try again.",
    });
  }
});

// ========================================
// STUDENT: CHANGE PASSWORD
// ========================================
router.put("/change-password", protectStudent, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message: "Please fill in all password fields.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "New password must be at least 8 characters long.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "New password and confirm password do not match.",
      });
    }

    const student = await Student.findById(req.student._id);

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

    const isMatch = await bcrypt.compare(
      currentPassword,
      student.password
    );

    if (!isMatch) {
      return res.status(401).json({
        message: "Current password is incorrect.",
      });
    }

    const isSamePassword = await bcrypt.compare(
      newPassword,
      student.password
    );

    if (isSamePassword) {
      return res.status(400).json({
        message: "New password must be different from your current password.",
      });
    }

    student.password = await bcrypt.hash(newPassword, 12);
    student.mustChangePassword = false;

    await student.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully.",
    });
  } catch (error) {
    console.error("Change Student Password Error:", error);

    return res.status(500).json({
      message: "Unable to change password. Please try again.",
    });
  }
});

// ========================================
// STUDENT: GET OWN PROFILE
// ========================================
router.get("/me", protectStudent, async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      student: {
        id: req.student._id,
        name: req.student.name,
        username: req.student.username,
        email: req.student.email,
        course: req.student.course,
        batch: req.student.batch,
        status: req.student.status,
        mustChangePassword: req.student.mustChangePassword,
      },
    });
  } catch (error) {
    console.error("Student Profile Error:", error);

    return res.status(500).json({
      message: "Unable to fetch student profile.",
    });
  }
});

module.exports = router;
