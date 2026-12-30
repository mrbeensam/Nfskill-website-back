
const Student = require("../models/Student");
const Attendance = require("../models/Attendance");

const getIndiaDate = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = {};

  parts.forEach((part) => {
    values[part.type] = part.value;
  });

  return `${values.year}-${values.month}-${values.day}`;
};

const getIndiaTime = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const hour = parts.find((part) => part.type === "hour").value;
  const minute = parts.find((part) => part.type === "minute").value;

  return `${hour}:${minute}`;
};

const addOneDay = (dateString) => {
  const date = new Date(`${dateString}T12:00:00Z`);

  date.setUTCDate(date.getUTCDate() + 1);

  return date.toISOString().slice(0, 10);
};

const addPreviousDay = (dateString) => {
  const date = new Date(`${dateString}T12:00:00Z`);

  date.setUTCDate(date.getUTCDate() - 1);

  return date.toISOString().slice(0, 10);
};

const isSunday = (dateString) => {
  return (
    new Date(`${dateString}T12:00:00Z`).getUTCDay() === 0
  );
};

const syncMissedAttendance = async () => {
  try {
    const today = getIndiaDate();
    const currentTime = getIndiaTime();

    // At 11:59 PM, today's attendance becomes final.
    const lastDate =
      currentTime >= "23:59"
        ? today
        : addPreviousDay(today);

    const students = await Student.find({
      status: "Active",
      course: {
        $nin: ["", "Not Assigned"],
      },
    }).select("_id course createdAt");

    for (const student of students) {
      let date = getIndiaDate(student.createdAt);

      while (date <= lastDate) {
        if (!isSunday(date)) {
          await Attendance.findOneAndUpdate(
            {
              student: student._id,
              date,
            },
            {
              $setOnInsert: {
                student: student._id,
                course: student.course,
                date,
                status: "Absent",
                checkIn: null,
                checkOut: null,
              },
            },
            {
              upsert: true,
              returnDocument: "after",
              setDefaultsOnInsert: true,
            }
          );
        }

        date = addOneDay(date);
      }
    }
  } catch (error) {
    console.error(
      "Attendance scheduler error:",
      error.message
    );
  }
};

module.exports = {
  getIndiaDate,
  getIndiaTime,
  isSunday,
  syncMissedAttendance,
};
