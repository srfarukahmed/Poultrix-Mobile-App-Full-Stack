import nodemailer from "nodemailer";
import type { Config } from "../../config.js";
import { MailJobs } from "../../db/models.js";
export function startMailWorker(config: Config) {
  if (!config.SMTP_HOST) return () => {};
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_SECURE === "true",
    requireTLS:
      config.NODE_ENV === "production" && config.SMTP_SECURE !== "true",
    ...(config.SMTP_USER
      ? { auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD } }
      : {}),
    disableFileAccess: true,
    disableUrlAccess: true,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  let busy = false;
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const now = new Date();
      const job = await MailJobs.findOneAndUpdate(
        {
          expiresAt: { $gt: now },
          attempts: { $lt: 5 },
          nextAttempt: { $lte: now },
          $or: [
            { status: "pending" },
            { status: "sending", leaseUntil: { $lt: now } },
          ],
        },
        {
          $set: { status: "sending", leaseUntil: new Date(Date.now() + 60000) },
          $inc: { attempts: 1 },
        },
        { returnDocument: "after" },
      );
      if (job) {
        try {
          await transport.sendMail({
            from: config.MAIL_FROM,
            to: job.to,
            subject: job.subject || "",
            text: job.text || "",
          });
          await MailJobs.updateOne(
            { _id: job._id },
            { $set: { status: "sent", text: "" } },
          );
        } catch {
          await MailJobs.updateOne(
            { _id: job._id },
            {
              $set: {
                status: job.attempts >= 5 ? "failed" : "pending",
                nextAttempt: new Date(
                  Date.now() + Math.min(3600000, 2 ** job.attempts * 10000),
                ),
              },
            },
          );
        }
      }
    } catch {
      console.error(
        "Mail worker operation failed; no recipient or reset token was logged.",
      );
    } finally {
      busy = false;
    }
  }
  const interval = setInterval(() => void tick(), 10000);
  interval.unref();
  void tick();
  return () => {
    clearInterval(interval);
    transport.close();
  };
}
