import "server-only"

import nodemailer, { type Transporter } from "nodemailer"

export interface OutgoingEmail {
  to: string
  subject: string
  text: string
  html: string
}

/**
 * Provider-neutral SMTP transport (Resend, Brevo, Cloudflare Email Service…), configured with
 * SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and EMAIL_FROM. Outside production, a missing
 * configuration prints the message to the server console so local sign-up stays testable.
 */
let transporter: Transporter | null = null

function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM)
}

function getTransporter() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 587)
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    })
  }
  return transporter
}

export async function sendEmail(message: OutgoingEmail): Promise<void> {
  if (!smtpConfigured()) {
    if (process.env.NODE_ENV === "production") throw new Error("SMTP is not configured")
    // eslint-disable-next-line no-console -- Development-only delivery stand-in.
    console.info(`[dev email] to=${message.to} subject=${message.subject}\n${message.text}`)
    return
  }
  await getTransporter().sendMail({ from: process.env.EMAIL_FROM, ...message })
}
