import express from "express";
import nodemailer from "nodemailer";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import Message from "./models/Message.js";

dotenv.config();

const app = express();

/* =======================
   MIDDLEWARE
======================= */
app.use(
  cors({
    origin: "http://localhost:8080", // Vite frontend
    methods: ["GET", "POST"],
  })
);

app.use(express.json());

/* =======================
   RATE LIMITER
======================= */
const contactLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 min
  max: 5,
});

/* =======================
   MONGODB CONNECTION
======================= */
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB error:", err.message));

/* =======================
   TEST ROUTE
======================= */
app.get("/", (req, res) => {
  res.send("Backend is running");
});

/* =======================
   CONTACT FORM ROUTE
======================= */
app.post("/send-email", contactLimiter, async (req, res) => {
  console.log("📩 /send-email HIT:", req.body);

  const { name, email, subject, message } = req.body;

  if (!name || !email || !message) {
    return res.status(400).json({
      success: false,
      message: "Missing required fields",
    });
  }

  try {
    /* ---------- GMAIL TRANSPORT ---------- */
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    // Verify Gmail connection
    await transporter.verify();
    console.log("✅ Gmail verified");

    /* ---------- SAVE TO DB ---------- */
    await Message.create({ name, email, subject, message });
    console.log("✅ Message saved to MongoDB");

    /* ---------- EMAIL TO YOU ---------- */
    await transporter.sendMail({
      from: `"Portfolio Contact" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      replyTo: email,
      subject: `New Message: ${subject || "No subject"}`,
      html: `
        <h3>New Contact Message</h3>
        <p><b>Name:</b> ${name}</p>
        <p><b>Email:</b> ${email}</p>
        <p><b>Message:</b></p>
        <p>${message}</p>
      `,
    });

    /* ---------- AUTO REPLY ---------- */
    await transporter.sendMail({
      from: `"Sonali Gupta" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Thanks for contacting me 😊",
      html: `
        <p>Hi ${name},</p>
        <p>Thanks for reaching out! I’ve received your message.</p>
        <p>I’ll get back to you soon.</p>
        <br/>
        <p>Best regards,<br/><b>Sonali Gupta</b></p>
      `,
    });

    res.status(200).json({ success: true });
  } catch (error) {
    console.error("❌ SEND EMAIL ERROR:", error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/* =======================
   START SERVER
======================= */
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});
