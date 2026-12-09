import nodemailer from 'nodemailer';
import { escapeHtml } from '../utils/helpers.js';

export { escapeHtml };

export const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmailNotification({ to, subject, html }) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('SMTP credentials are not configured; email notification skipped.');
    return;
  }

  try {
    await transporter.sendMail({
      from: `"Errands Support" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html
    });
  } catch (error) {
    console.error('Email notification failed:', error.message);
  }
}

export async function sendStaffPasswordSetupEmail({ to, name, role, resetLink }) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    const error = new Error('Staff login invitations are unavailable until SMTP is configured.');
    error.statusCode = 503;
    throw error;
  }

  const roleLabel = role === 'employee' ? 'front desk employee' : 'rider';
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(resetLink);
  try {
    await transporter.sendMail({
      from: `"Run My Errand" <${process.env.SMTP_USER}>`,
      to,
      subject: 'Set up your Run My Errand staff account',
      text: `Hello ${name},\n\nA Run My Errand ${roleLabel} account is ready for you. Use this secure link to set your password:\n${resetLink}\n\nIf you did not expect this email, contact your administrator.`,
      html: `<p>Hello ${safeName},</p>
        <p>A Run My Errand ${escapeHtml(roleLabel)} account is ready for you.</p>
        <p>Use the secure link below to set your password:</p>
        <p><a href="${safeLink}">Set your password</a></p>
        <p>If you did not expect this email, contact your administrator.</p>`
    });
  } catch (sendError) {
    console.error('Staff password setup email failed:', sendError.message);
    const error = new Error('Unable to send the password setup link. Check email configuration and try again.');
    error.statusCode = 502;
    throw error;
  }
}
