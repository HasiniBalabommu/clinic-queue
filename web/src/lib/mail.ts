import { AsyncLocalStorage } from 'node:async_hooks';
import nodemailer from 'nodemailer';

export const mailReady = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
/** Without email settings, codes are shown on screen, but never on a live site. */
export const testCodes = () => process.env.NODE_ENV !== 'production' && !mailReady();

const g = globalThis as unknown as { __codes?: Map<string, string> };
export const codes = (g.__codes ??= new Map());

/** The login library hides sending errors, so this remembers them and the person can be told. */
export const mailWatch = new AsyncLocalStorage<{ failed: boolean }>();

export async function sendCode(email: string, code: string) {
  try { await send(email, code); } catch (e) { const w = mailWatch.getStore(); if (w) w.failed = true; throw e; }
}
async function send(email: string, code: string) {
  if (testCodes()) { codes.set(email, code); console.log(`[test mode] login code for ${email}: ${code}`); return; }
  if (!mailReady()) throw new Error('Email is not set up (SMTP_HOST, SMTP_USER, SMTP_PASS)');
  const port = Number(process.env.SMTP_PORT || 587);
  const t = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }, connectionTimeout: 10_000
  });
  await t.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER, to: email,
    subject: `${code} is your clinic login code`,
    text: `Your login code is ${code}\n\nIt works for 5 minutes. If you did not ask for it, ignore this email.\n\nआपका लॉगिन कोड ${code} है। यह 5 मिनट तक चलेगा।`,
    html: `<div style="font:16px/1.5 sans-serif;color:#12211f"><p>Your login code / आपका लॉगिन कोड</p><p style="font-size:34px;font-weight:700;letter-spacing:6px;margin:8px 0">${code}</p><p>It works for 5 minutes. If you did not ask for it, ignore this email.</p></div>`
  });
}
