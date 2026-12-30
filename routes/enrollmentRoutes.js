
const express = require("express");
const Enrollment = require("../models/Enrollment");
const { protectAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", protectAdmin, async (req, res) => {
  try {
    const enrollments = await Enrollment.find().sort({ createdAt: -1 });
    res.json(enrollments);
  } catch {
    res.status(500).json({ message: "Failed to load enrollments." });
  }
});

router.patch("/:id", protectAdmin, async (req, res) => {
  try {
    const updates = {};

    if (req.body.status) updates.status = req.body.status;
    if (req.body.feeStatus) updates.feeStatus = req.body.feeStatus;

    const updated = await Enrollment.findByIdAndUpdate(
      req.params.id,
      updates,
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!updated) {
      return res.status(404).json({ message: "Enrollment not found." });
    }

    res.json(updated);
  } catch {
    res.status(500).json({ message: "Failed to update enrollment." });
  }
});

module.exports = router;
