import { NextRequest } from "next/server";
import nodemailer from "nodemailer";

const client = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(req: NextRequest) {
  try {
    const { content, subject } = await req.json();

    if (
      typeof content !== "string" ||
      typeof subject !== "string" ||
      !content.trim() ||
      !subject.trim() ||
      subject.length > 200 ||
      content.length > 10000
    ) {
      return new Response(null, { status: 400 });
    }

    const safeSubject = subject.replace(/[\r\n]/g, " ").trim();
    const safeHtml = escapeHtml(content).replace(/\r?\n/g, "<br />");

    await client.sendMail({
      html: safeHtml,
      subject: safeSubject,
      to: process.env.MAIL_USER!,
    });

    return new Response(null, { status: 200 });
  } catch (err) {
    console.log(err);
    return new Response(null, { status: 500 });
  }
}
