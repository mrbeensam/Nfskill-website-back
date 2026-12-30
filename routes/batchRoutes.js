
const express = require("express");
const Batch = require("../models/Batch");
const { protectAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const batches = await Batch.find().sort({ createdAt: -1 });
    res.json(batches);
  } catch {
    res.status(500).json({ message: "Failed to load batches." });
  }
});

router.post("/", protectAdmin, async (req, res) => {
  try {
    const { name, course, instructor, timing, seats, status } = req.body;

    if (!name || !course) {
      return res
        .status(400)
        .json({ message: "Please enter a batch name and select a course." });
    }

    const created = await Batch.create({
      name,
      course,
      instructor: instructor || "TBA",
      timing: timing || "TBD",
      seats: seats || "0 / 30",
      status: status || "Scheduled",
    });

    res.status(201).json(created);
  } catch {
    res.status(500).json({ message: "Failed to create batch." });
  }
});

router.patch("/:id/status", protectAdmin, async (req, res) => {
  try {
    const { status } = req.body;

    const updated = await Batch.findByIdAndUpdate(
      req.params.id,
      { status },
      { returnDocument: "after", runValidators: true }
    );

    if (!updated) return res.status(404).json({ message: "Batch not found." });

    res.json(updated);
  } catch {
    res.status(500).json({ message: "Failed to update batch status." });
  }
});

router.delete("/:id", protectAdmin, async (req, res) => {
  try {
    const deleted = await Batch.findByIdAndDelete(req.params.id);

    if (!deleted) return res.status(404).json({ message: "Batch not found." });

    res.json({ message: "Batch removed." });
  } catch {
    res.status(500).json({ message: "Failed to delete batch." });
  }
});

module.exports = router;
