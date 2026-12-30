
const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    dueDate: {
      type: Date,
      required: true,
    },

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },

    course: {
      type: String,
      trim: true,
      default: "",
    },

    batch: {
      type: String,
      trim: true,
      default: "",
    },

    submission: {
      answer: {
        type: String,
        trim: true,
        default: "",
      },

      githubLink: {
        type: String,
        trim: true,
        default: "",
      },

      submittedAt: {
        type: Date,
        default: null,
      },

      status: {
        type: String,
        enum: ["Pending", "Submitted", "Reviewed"],
        default: "Pending",
      },

      feedback: {
        type: String,
        trim: true,
        default: "",
      },
    },

    createdBy: {
      type: String,
      default: "Admin",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Assignment", assignmentSchema);
