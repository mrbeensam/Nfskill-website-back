
const express = require("express");
const mongoose = require("mongoose");

const Assignment = require("../models/Assignment");
const Student = require("../models/Student");

const {
  protectAdmin,
  protectStudent,
} = require("../middleware/authMiddleware");

const router = express.Router();

// ADMIN: GET ALL ASSIGNMENTS
router.get("/admin/all", protectAdmin, async (req, res) => {
  try {
    const assignments = await Assignment.find()
      .populate("student", "name username email course batch")
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, assignments });
  } catch (error) {
    console.error("Fetch Assignments Error:", error);
    return res.status(500).json({ message: "Unable to fetch assignments." });
  }
});

// ADMIN: CREATE ASSIGNMENT
router.post("/admin/create", protectAdmin, async (req, res) => {
  try {
    const { title, description, dueDate, studentId } = req.body;

    if (!title?.trim() || !description?.trim() || !dueDate || !studentId) {
      return res.status(400).json({ message: "Please fill all assignment fields." });
    }

    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ message: "Invalid student ID." });
    }

    const parsedDueDate = new Date(dueDate);

    if (Number.isNaN(parsedDueDate.getTime())) {
      return res.status(400).json({ message: "Invalid due date." });
    }

    const student = await Student.findById(studentId);

    if (!student) {
      return res.status(404).json({ message: "Student not found." });
    }

    if (student.status !== "Active") {
      return res.status(400).json({
        message: "Cannot assign work to an inactive student.",
      });
    }

    const assignment = await Assignment.create({
      title: title.trim(),
      description: description.trim(),
      dueDate: parsedDueDate,
      student: student._id,
      course: student.course,
      batch: student.batch,
      createdBy: "Admin",
    });

    const populatedAssignment = await Assignment.findById(assignment._id)
      .populate("student", "name username email course batch");

    return res.status(201).json({
      success: true,
      message: "Assignment created successfully.",
      assignment: populatedAssignment,
    });
  } catch (error) {
    console.error("Create Assignment Error:", error);
    return res.status(500).json({ message: "Unable to create assignment." });
  }
});

// ADMIN: UPDATE ASSIGNMENT
router.put("/admin/:id", protectAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, dueDate } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid assignment ID." });
    }

    if (!title?.trim() || !description?.trim() || !dueDate) {
      return res.status(400).json({
        message: "Title, description and due date are required.",
      });
    }

    const parsedDueDate = new Date(dueDate);

    if (Number.isNaN(parsedDueDate.getTime())) {
      return res.status(400).json({ message: "Invalid due date." });
    }

    const assignment = await Assignment.findByIdAndUpdate(
      id,
      {
        title: title.trim(),
        description: description.trim(),
        dueDate: parsedDueDate,
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).populate("student", "name username email course batch");

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    return res.status(200).json({
      success: true,
      message: "Assignment updated successfully.",
      assignment,
    });
  } catch (error) {
    console.error("Update Assignment Error:", error);
    return res.status(500).json({ message: "Unable to update assignment." });
  }
});

// ADMIN: DELETE ASSIGNMENT
router.delete("/admin/:id", protectAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid assignment ID." });
    }

    const assignment = await Assignment.findByIdAndDelete(id);

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    return res.status(200).json({
      success: true,
      message: "Assignment deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Assignment Error:", error);
    return res.status(500).json({ message: "Unable to delete assignment." });
  }
});

// STUDENT: GET OWN ASSIGNMENTS
router.get("/my", protectStudent, async (req, res) => {
  try {
    const assignments = await Assignment.find({
      student: req.student._id,
    }).sort({ dueDate: 1 });

    return res.status(200).json({ success: true, assignments });
  } catch (error) {
    console.error("Fetch Student Assignments Error:", error);
    return res.status(500).json({
      message: "Unable to fetch your assignments.",
    });
  }
});

// STUDENT: SUBMIT ASSIGNMENT (BOTH FIELDS REQUIRED)
router.post("/:id/submit", protectStudent, async (req, res) => {
  try {
    const { id } = req.params;
    const { answer, githubLink } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid assignment ID." });
    }

    const cleanAnswer = typeof answer === "string" ? answer.trim() : "";
    const cleanGithubLink =
      typeof githubLink === "string" ? githubLink.trim() : "";

    if (!cleanAnswer) {
      return res.status(400).json({
        message: "Written answer is required.",
      });
    }

    if (!cleanGithubLink) {
      return res.status(400).json({
        message: "GitHub repository link is required.",
      });
    }

    if (!/^https:\/\/(www\.)?github\.com\/.+/i.test(cleanGithubLink)) {
      return res.status(400).json({
        message: "Please enter a valid GitHub repository link.",
      });
    }

    const assignment = await Assignment.findOne({
      _id: id,
      student: req.student._id,
    });

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    assignment.submission.answer = cleanAnswer;
    assignment.submission.githubLink = cleanGithubLink;
    assignment.submission.submittedAt = new Date();
    assignment.submission.status = "Submitted";
    assignment.submission.feedback = "";

    await assignment.save();

    return res.status(200).json({
      success: true,
      message: "Assignment submitted successfully.",
      assignment,
    });
  } catch (error) {
    console.error("Submit Assignment Error:", error);
    return res.status(500).json({
      message: "Unable to submit assignment.",
    });
  }
});

// ADMIN: REVIEW STUDENT SUBMISSION
router.patch("/admin/:id/review", protectAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { feedback } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid assignment ID." });
    }

    const assignment = await Assignment.findById(id);

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    if (
      assignment.submission.status !== "Submitted" &&
      assignment.submission.status !== "Reviewed"
    ) {
      return res.status(400).json({
        message: "This assignment has not been submitted yet.",
      });
    }

    assignment.submission.status = "Reviewed";
    assignment.submission.feedback = feedback?.trim() || "";

    await assignment.save();

    const updatedAssignment = await Assignment.findById(id)
      .populate("student", "name username email course batch");

    return res.status(200).json({
      success: true,
      message: "Submission reviewed successfully.",
      assignment: updatedAssignment,
    });
  } catch (error) {
    console.error("Review Assignment Error:", error);
    return res.status(500).json({
      message: "Unable to review submission.",
    });
  }
});

module.exports = router;
