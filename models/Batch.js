const mongoose = require("mongoose");

const batchSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    course: { type: String, required: true, trim: true },
    instructor: { type: String, default: "TBA", trim: true },
    timing: { type: String, default: "TBD", trim: true },
    seats: { type: String, default: "0 / 30", trim: true },
    status: {
      type: String,
      enum: ["Scheduled", "Active", "Completed"],
      default: "Scheduled",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Batch", batchSchema);
