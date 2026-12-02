import { sendMail } from "../../src/lib/cms/mail.js";
/**
 * Cloudflare Pages Function: POST /api/contact
 * Stores contact form submissions in D1 and optionally sends a notification email.
 *
 * Required: D1 database bound as "DB" (see wrangler.toml).
 * Notifications: set NOTIFICATION_EMAIL and bind the private Cloudflare MAILER service.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

function sanitize(str) {
  if (typeof str !== "string") return "";
  return str.slice(0, 2000).trim();
}

async function sendNotificationEmail({ to, subject, submission }, env) {
  await sendMail(env, {
    to,
    subject,
    replyTo: submission.email,
    text: `New Quan Electrical website enquiry\n\nName: ${submission.name}\nEmail: ${submission.email}\nPhone: ${submission.phone || "(not provided)"}\n\n${submission.message}\n\nSubmitted: ${submission.submittedAt}`,
  });
}

export async function onRequestPost(context) {
  try {
    const { request, env } = context;
    const db = env.DB;

    if (!db) {
      console.error('Contact form: D1 binding "DB" not configured.');
      return jsonResponse(
        {
          success: false,
          error: "Form is not configured. Please try again later.",
        },
        503,
      );
    }

    const body = await request.json();

    const name = sanitize(body.name);
    const email = sanitize(body.email);
    const phone = sanitize(body.phone || "");
    const message = sanitize(body.message);

    if (!name || !email || !message) {
      return jsonResponse(
        { success: false, error: "Name, email and message are required." },
        400,
      );
    }

    const result = await db
      .prepare(
        "INSERT INTO contact_submissions (name, email, phone, message) VALUES (?, ?, ?, ?)",
      )
      .bind(name, email, phone, message)
      .run();

    let notificationSent = false;
    if (env.NOTIFICATION_EMAIL) {
      try {
        await sendNotificationEmail(
          {
            to: env.NOTIFICATION_EMAIL,
            subject: `Contact form: ${name}`,
            submission: {
              name,
              email,
              phone,
              message,
              submittedAt: new Date().toISOString(),
            },
          },
          env,
        );
        notificationSent = true;
      } catch (error) {
        console.error(
          "Contact notification could not be delivered through Cloudflare.",
        );
      }
    }

    return jsonResponse({
      success: true,
      message:
        "Thank you. Your message has been received. We will get back to you soon.",
      notificationSent,
    });
  } catch (e) {
    console.error("Contact API error:", e);
    return jsonResponse(
      {
        success: false,
        error: "Something went wrong. Please try again or email us directly.",
      },
      500,
    );
  }
}

export function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}
