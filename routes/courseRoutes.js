
const express = require("express");
const Course = require("../models/Course");
const { protectAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const courses = await Course.find().sort({ createdAt: -1 });
    res.json(courses);
  } catch {
    res.status(500).json({ message: "Failed to load courses." });
  }
});

router.post("/", protectAdmin, async (req, res) => {
  try {
    const { code, course, fees } = req.body;

    if (!code || !course || !fees) {
      return res
        .status(400)
        .json({ message: "Please enter course code, course name, and fees." });
    }

    const created = await Course.create({ code, course, fees });
    res.status(201).json(created);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: "Course code already exists." });
    }

    res.status(500).json({ message: "Failed to create course." });
  }
});

router.put("/:id", protectAdmin, async (req, res) => {
  try {
    const { code, course, fees } = req.body;

    const updated = await Course.findByIdAndUpdate(
      req.params.id,
      { code, course, fees },
      { returnDocument: "after", runValidators: true }
    );

    if (!updated) return res.status(404).json({ message: "Course not found." });

    res.json(updated);
  } catch {
    res.status(500).json({ message: "Failed to update course." });
  }
});

router.delete("/:id", protectAdmin, async (req, res) => {
  try {
    const deleted = await Course.findByIdAndDelete(req.params.id);

    if (!deleted) return res.status(404).json({ message: "Course not found." });

    res.json({ message: "Course deleted." });
  } catch {
    res.status(500).json({ message: "Failed to delete course." });
  }
});

module.exports = router;
