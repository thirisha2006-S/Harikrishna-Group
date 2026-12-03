import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { prisma } from './prisma.js';
import type { NotificationChannel } from '@prisma/client';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!env.smtp.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  return transporter;
}

export async function sendEmail(to: string, subject: string, body: string): Promise<boolean> {
  const tx = getTransporter();
  if (!tx) {
    console.log(`[email:dev] to=${to} subject=${subject}`);
    return false;
  }
  try {
    await tx.sendMail({ from: env.smtp.from, to, subject, text: body });
    return true;
  } catch (err) {
    console.error('Email send failed', err);
    return false;
  }
}

async function sendTwilio(to: string, body: string, channel: 'sms' | 'whatsapp'): Promise<boolean> {
  if (!env.twilio.accountSid || !env.twilio.authToken) {
    console.log(`[${channel}:dev] to=${to} body=${body}`);
    return false;
  }
  const from = channel === 'whatsapp' ? env.twilio.whatsappFrom : env.twilio.accountSid;
  const url = `https://api.twilio.com/2010-04-01/Accounts/${env.twilio.accountSid}/Messages.json`;
  const auth = Buffer.from(`${env.twilio.accountSid}:${env.twilio.authToken}`).toString('base64');
  const params = new URLSearchParams({
    To: channel === 'whatsapp' ? `whatsapp:${to}` : to,
    From: channel === 'whatsapp' ? from : from,
    Body: body,
  });
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    });
    return res.ok;
  } catch (err) {
    console.error('Twilio send failed', err);
    return false;
  }
}

export async function sendSms(to: string, body: string): Promise<boolean> {
  return sendTwilio(to, body, 'sms');
}

export async function sendWhatsapp(to: string, body: string): Promise<boolean> {
  return sendTwilio(to, body, 'whatsapp');
}

export interface NotifyInput {
  userId: string;
  title: string;
  body: string;
  channels?: NotificationChannel[];
  meta?: Record<string, unknown>;
  emailTo?: string;
  phoneTo?: string;
}

/**
 * Persists an in-app notification and dispatches to the requested external
 * channels. Delivery is best-effort; failures never break the request flow.
 */
export async function notify(input: NotifyInput): Promise<void> {
  const channels = input.channels ?? ['IN_APP'];
  if (channels.includes('IN_APP')) {
    await prisma.notification.create({
      data: {
        userId: input.userId,
        channel: 'IN_APP',
        title: input.title,
        body: input.body,
        meta: input.meta as never,
      },
    });
  }
  if (channels.includes('EMAIL') && input.emailTo) {
    await sendEmail(input.emailTo, input.title, input.body);
  }
  if (channels.includes('SMS') && input.phoneTo) {
    await sendSms(input.phoneTo, input.body);
  }
  if (channels.includes('WHATSAPP') && input.phoneTo) {
    await sendWhatsapp(input.phoneTo, input.body);
  }
}