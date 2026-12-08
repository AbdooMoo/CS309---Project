import nodemailer from 'nodemailer';

export function isEmailConfigured() {
  const host = String(process.env.SMTP_HOST || '').trim();
  if (!host || host === 'smtp.example.com') {
    return false;
  }
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (isLocal) {
    return true;
  }
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createTransporter() {
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const config = {
    host: process.env.SMTP_HOST,
    port,
    secure,
  };

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    config.auth = {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    };
  }

  return nodemailer.createTransport(config);
}

function getFromAddress() {
  return process.env.SMTP_FROM || process.env.SMTP_USER || 'UniTrack <no-reply@unitrack.edu>';
}

export async function sendOtpEmail({ to, fullName, otp }) {
  if (!isEmailConfigured()) {
    const err = new Error('Email service is not configured. Unable to send verification code.');
    err.status = 503;
    throw err;
  }

  const transporter = createTransporter();
  const recipientName = fullName || 'User';

  await transporter.sendMail({
    from: getFromAddress(),
    to,
    subject: 'UniTrack Email Verification Code',
    text: `Hello ${recipientName},\n\nYour UniTrack verification code is: ${otp}\n\nThis code expires in 10 minutes. Do not share it with anyone.\n\nUniTrack Smart Attendance System`,
    html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#FAF7F2;border:1px solid #E9E0D7;border-radius:12px;">
      <h2 style="color:#5A1828;margin:0 0 12px;">UniTrack Email Verification</h2>
      <p style="color:#252329;margin:0 0 16px;">Hello ${recipientName},</p>
      <p style="color:#252329;margin:0 0 16px;">Use the verification code below to activate your UniTrack account:</p>
      <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#5A1828;background:#FFFFFF;border:1px solid #E9E0D7;border-radius:8px;padding:14px 20px;text-align:center;margin:0 0 16px;">${otp}</div>
      <p style="color:#85818A;font-size:13px;margin:0;">This code expires in 10 minutes and can only be used once.</p>
    </div>`,
  });
}

export async function sendPasswordResetEmail({ to, fullName, resetUrl }) {
  if (!isEmailConfigured()) {
    const err = new Error('Email service is not configured. Unable to send password reset email.');
    err.status = 503;
    throw err;
  }

  const transporter = createTransporter();
  const recipientName = fullName || 'User';

  await transporter.sendMail({
    from: getFromAddress(),
    to,
    subject: 'UniTrack Password Reset Request',
    text: `Hello ${recipientName},\n\nWe received a request to reset your UniTrack password.\nOpen the link below within 15 minutes:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.\n\nUniTrack Smart Attendance System`,
    html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#FAF7F2;border:1px solid #E9E0D7;border-radius:12px;">
      <h2 style="color:#5A1828;margin:0 0 12px;">Reset Your UniTrack Password</h2>
      <p style="color:#252329;margin:0 0 16px;">Hello ${recipientName},</p>
      <p style="color:#252329;margin:0 0 20px;">Click the button below to choose a new password. This link expires in 15 minutes and can only be used once.</p>
      <p style="text-align:center;margin:0 0 20px;">
        <a href="${resetUrl}" style="display:inline-block;background:#5A1828;color:#FFFFFF;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px;">Reset Password</a>
      </p>
      <p style="color:#85818A;font-size:12px;margin:0;">If you did not request a password reset, please ignore this message.</p>
    </div>`,
  });
}
