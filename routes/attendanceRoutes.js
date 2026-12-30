const express = require("express");

const Attendance = require("../models/Attendance");
const Student = require("../models/Student");

const {
  protectAdmin,
  protectStudent,
} = require("../middleware/authMiddleware");

const {
  getIndiaDate,
  getIndiaTime,
  isSunday,
  syncMissedAttendance,
} = require("../utils/attendanceScheduler");

const router = express.Router();

// ========================================
// ADMIN: DASHBOARD ATTENDANCE OVERVIEW
// ========================================
router.get("/admin/overview", protectAdmin, async (req, res) => {
  try {
    await syncMissedAttendance();

    const today = getIndiaDate();
    const currentTime = getIndiaTime();
    const holiday = isSunday(today);
    const dayCompleted = currentTime >= "23:59";

    const students = await Student.find({
      status: "Active",
      course: {
        $nin: ["", "Not Assigned"],
      },
    }).select("_id");

    const studentIds = students.map((student) => student._id);

    const records = holiday
      ? []
      : await Attendance.find({
          date: today,
          student: { $in: studentIds },
        }).populate("student", "name username course batch");

    const present = records.filter(
      (record) => record.status === "Present"
    ).length;

    const absent = dayCompleted
      ? records.filter((record) => record.status === "Absent").length
      : 0;

    const pending = holiday
      ? 0
      : Math.max(students.length - present - absent, 0);

    const recentCheckIns = await Attendance.find({
      checkIn: { $ne: null },
      student: { $in: studentIds },
    })
      .populate("student", "name username course batch")
      .sort({ checkIn: -1 })
      .limit(5);

    return res.status(200).json({
      success: true,
      attendance: {
        date: today,
        isHoliday: holiday,
        totalStudents: holiday ? 0 : students.length,
        present: holiday ? 0 : present,
        absent: holiday ? 0 : absent,
        pending,
      },
      recentCheckIns,
    });
  } catch (error) {
    console.error("Admin Attendance Overview Error:", error);

    return res.status(500).json({
      message: "Unable to load attendance overview.",
    });
  }
});

// ========================================
// STUDENT: GET OWN ATTENDANCE HISTORY
// ========================================
router.get("/my", protectStudent, async (req, res) => {
  try {
    await syncMissedAttendance();

    const records = await Attendance.find({
      student: req.student._id,
    }).sort({ date: -1 });

    res.status(200).json({
      course: req.student.course,
      records,
    });
  } catch (error) {
    console.error("Fetch attendance:", error);

    res.status(500).json({
      message: "Unable to fetch attendance.",
    });
  }
});

// ========================================
// STUDENT: CHECK IN
// ========================================
router.post("/check-in", protectStudent, async (req, res) => {
  try {
    const today = getIndiaDate();
    const currentTime = getIndiaTime();

    if (isSunday(today)) {
      return res.status(400).json({
        message: "Sunday is a holiday. Attendance is unavailable.",
      });
    }

    if (currentTime >= "23:59") {
      return res.status(400).json({
        message: "Check-in time is over for today.",
      });
    }

    if (
      !req.student.course ||
      req.student.course === "Not Assigned"
    ) {
      return res.status(400).json({
        message: "No course is assigned to your account.",
      });
    }

    const existing = await Attendance.findOne({
      student: req.student._id,
      date: today,
    });

    if (existing && existing.checkIn) {
      return res.status(409).json({
        message: "You have already checked in today.",
      });
    }

    const attendance = await Attendance.findOneAndUpdate(
      {
        student: req.student._id,
        date: today,
      },
      {
        $set: {
          course: req.student.course,
          checkIn: new Date(),
          status: "Present",
        },
        $setOnInsert: {
          student: req.student._id,
          date: today,
        },
      },
      {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
      }
    );

    res.status(200).json({
      message: "Check-in successful. You are marked Present.",
      attendance,
    });
  } catch (error) {
    console.error("Check-in error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Attendance already exists for today.",
      });
    }

    res.status(500).json({
      message: "Unable to mark attendance.",
    });
  }
});

// ========================================
// STUDENT: CHECK OUT
// ========================================
router.post("/check-out", protectStudent, async (req, res) => {
  try {
    const today = getIndiaDate();

    if (isSunday(today)) {
      return res.status(400).json({
        message: "Sunday is a holiday.",
      });
    }

    const attendance = await Attendance.findOne({
      student: req.student._id,
      date: today,
    });

    if (!attendance || !attendance.checkIn) {
      return res.status(400).json({
        message: "Please check in before checking out.",
      });
    }

    if (attendance.checkOut) {
      return res.status(409).json({
        message: "You have already checked out today.",
      });
    }

    attendance.checkOut = new Date();

    await attendance.save();

    res.status(200).json({
      message: "Check-out successful.",
      attendance,
    });
  } catch (error) {
    console.error("Check-out error:", error);

    res.status(500).json({
      message: "Unable to check out.",
    });
  }
});

module.exports = router;