import { HTTPException } from 'hono/http-exception';

export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY?.trim() && process.env.MAIL_FROM?.trim());

export async function deliverEmail(to: string, subject: string, text: string, key: string) {
  if (!emailEnabled()) throw new HTTPException(503, { message: 'Email is temporarily unavailable.' });
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(9000),
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Idempotency-Key': key },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text }),
  });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}.`);
}
