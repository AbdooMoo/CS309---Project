import nodemailer from 'nodemailer';

let cachedEtherealAccount = null;

function getEmailMode() {
  const host = String(process.env.SMTP_HOST || '').trim();
  const service = String(process.env.SMTP_SERVICE || '').trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const normalizedHost = host.toLowerCase();
    if (normalizedHost === 'ethereal' || normalizedHost === 'console') {
      return normalizedHost;
    }
  }

  if (service) {
    return process.env.SMTP_USER && process.env.SMTP_PASS ? 'smtp' : null;
  }

  if (!host || host === 'smtp.example.com') {
    return null;
  }

  if (host === 'localhost' || host === '127.0.0.1') {
    return 'smtp';
  }

  return process.env.SMTP_USER && process.env.SMTP_PASS ? 'smtp' : null;
}

export function isEmailConfigured() {
  return getEmailMode() !== null;
}

function createSmtpTransporter() {
  const service = String(process.env.SMTP_SERVICE || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  const config = service
    ? { service }
    : {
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

async function getEtherealTransporter() {
  if (!cachedEtherealAccount) {
    cachedEtherealAccount = await nodemailer.createTestAccount();
  }
  return nodemailer.createTransport({
    host: cachedEtherealAccount.smtp.host,
    port: cachedEtherealAccount.smtp.port,
    secure: cachedEtherealAccount.smtp.secure,
    auth: {
      user: cachedEtherealAccount.user,
      pass: cachedEtherealAccount.pass,
    },
  });
}

function getFromAddress() {
  return process.env.SMTP_FROM || process.env.SMTP_USER || 'UniTrack <no-reply@unitrack.edu>';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function deliverMail(mailOptions, unavailableMessage) {
  const mode = getEmailMode();
  if (!mode) {
    const err = new Error(unavailableMessage);
    err.status = 503;
    throw err;
  }

  if (mode === 'console') {
    const transporter = nodemailer.createTransport({ jsonTransport: true });
    await transporter.sendMail(mailOptions);
    console.info(`\n[UniTrack Mail - Console Mode]\nTo: ${mailOptions.to}\nSubject: ${mailOptions.subject}\n${mailOptions.text}\n`);
    return { mode };
  }

  if (mode === 'ethereal') {
    try {
      const transporter = await getEtherealTransporter();
      const info = await transporter.sendMail(mailOptions);
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.info(`[UniTrack Mail] Preview email for ${mailOptions.to}: ${previewUrl}`);
      }
      return { mode, previewUrl };
    } catch (error) {
      cachedEtherealAccount = null;
      const fallback = nodemailer.createTransport({ jsonTransport: true });
      await fallback.sendMail(mailOptions);
      console.warn(`[UniTrack Mail] Ethereal unavailable (${error.message}). Falling back to console output.`);
      console.info(`\n[UniTrack Mail - Dev Fallback]\nTo: ${mailOptions.to}\nSubject: ${mailOptions.subject}\n${mailOptions.text}\n`);
      return { mode: 'console' };
    }
  }

  const transporter = createSmtpTransporter();
  await transporter.sendMail(mailOptions);
  return { mode: 'smtp' };
}

export async function sendOtpEmail({ to, fullName, otp }) {
  const recipientName = fullName || 'User';
  const safeName = escapeHtml(recipientName);
  const safeOtp = escapeHtml(otp);

  return deliverMail(
    {
      from: getFromAddress(),
      to,
      subject: 'UniTrack Email Verification Code',
      text: `Hello ${recipientName},\n\nYour UniTrack verification code is: ${otp}\n\nThis code expires in 10 minutes. Do not share it with anyone.\n\nUniTrack Smart Attendance System`,
      html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#FAF7F2;border:1px solid #E9E0D7;border-radius:12px;">
      <h2 style="color:#5A1828;margin:0 0 12px;">UniTrack Email Verification</h2>
      <p style="color:#252329;margin:0 0 16px;">Hello ${safeName},</p>
      <p style="color:#252329;margin:0 0 16px;">Use the verification code below to verify your email and complete your UniTrack registration:</p>
      <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#5A1828;background:#FFFFFF;border:1px solid #E9E0D7;border-radius:8px;padding:14px 20px;text-align:center;margin:0 0 16px;">${safeOtp}</div>
      <p style="color:#85818A;font-size:13px;margin:0;">This code expires in 10 minutes and can only be used once.</p>
    </div>`,
    },
    'Email service is not configured. Unable to send verification code.'
  );
}

export async function sendPasswordResetEmail({ to, fullName, resetUrl }) {
  const recipientName = fullName || 'User';
  const safeName = escapeHtml(recipientName);
  const safeUrl = escapeHtml(resetUrl);

  return deliverMail(
    {
      from: getFromAddress(),
      to,
      subject: 'UniTrack Password Reset Request',
      text: `Hello ${recipientName},\n\nWe received a request to reset your UniTrack password.\nOpen the link below within 15 minutes:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.\n\nUniTrack Smart Attendance System`,
      html: `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#FAF7F2;border:1px solid #E9E0D7;border-radius:12px;">
      <h2 style="color:#5A1828;margin:0 0 12px;">Reset Your UniTrack Password</h2>
      <p style="color:#252329;margin:0 0 16px;">Hello ${safeName},</p>
      <p style="color:#252329;margin:0 0 20px;">Click the button below to choose a new password. This link expires in 15 minutes and can only be used once.</p>
      <p style="text-align:center;margin:0 0 20px;">
        <a href="${safeUrl}" style="display:inline-block;background:#5A1828;color:#FFFFFF;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px;">Reset Password</a>
      </p>
      <p style="color:#85818A;font-size:12px;margin:0;">If you did not request a password reset, please ignore this message.</p>
    </div>`,
    },
    'Email service is not configured. Unable to send password reset email.'
  );
}
