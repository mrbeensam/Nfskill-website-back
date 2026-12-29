
require("dotenv").config();

const mongoose = require("mongoose");
const readline = require("readline");
const Admin = require("./models/Admin");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (question) =>
  new Promise((resolve) => rl.question(question, resolve));

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("\n=== NF SKILLS ADMIN SETUP ===\n");

    const email = (await ask("Admin Email: ")).trim().toLowerCase();
    const password = await ask("Admin Password: ");
    const adminCode = await ask("Admin Security Code: ");

    if (!email || !password || !adminCode) {
      throw new Error("All fields are required.");
    }

    if (password.length < 6 || adminCode.length < 6) {
      throw new Error("Password and admin code must be at least 6 characters.");
    }

    const existingAdmin = await Admin.findOne({ email });

    if (existingAdmin) {
      throw new Error("An admin with this email already exists.");
    }

    await Admin.create({
      email,
      password,
      adminCode,
      role: "admin",
    });

    console.log("\nSUCCESS! Admin account created.");
    console.log("Email:", email);
    console.log("You can now log in to your admin dashboard.");

  } catch (error) {
    console.error("\nERROR:", error.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
}

createAdmin();
