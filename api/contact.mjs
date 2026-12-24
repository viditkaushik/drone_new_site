import nodemailer from 'nodemailer';

const sender = 'cofounder@orcasystems.in';
const recipient = 'contact@orcasystems.in';
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i;

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Use the contact form to send your message.' });
  }

  if (request.headers['sec-fetch-site'] === 'cross-site' ||
      request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return response.status(415).json({ error: 'Use the contact form to send your message.' });
  }

  if (Number(request.headers['content-length']) > 32_768) {
    return response.status(413).json({ error: 'Please shorten your message and try again.' });
  }

  let body;
  try {
    body = request.body;
  } catch {
    return response.status(400).json({ error: 'Please check your details and try again.' });
  }

  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  const message = typeof body?.message === 'string' ? body.message.trim() : '';

  if (!name || name.length > 120 || email.length > 254 || !emailPattern.test(email) ||
      !message || message.length > 3000) {
    return response.status(400).json({ error: 'Enter a name, valid email address and a message of up to 3,000 characters.' });
  }

  if (body.website) {
    return response.status(400).json({ error: 'Please reload the page and try again.' });
  }

  const pass = process.env.ZOHO_SMTP_PASSWORD;
  if (!pass) {
    console.error('Contact mail is missing its SMTP password.');
    return response.status(503).json({ error: 'The form is temporarily unavailable. Please use the contact email.' });
  }

  const transport = nodemailer.createTransport({
    host: process.env.ZOHO_SMTP_HOST || 'smtppro.zoho.in',
    port: 465,
    secure: true,
    auth: { user: sender, pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
  });

  try {
    const result = await transport.sendMail({
      from: { name: 'Orca Tech Website', address: sender },
      to: recipient,
      replyTo: { address: email },
      subject: 'New Orca Tech website enquiry',
      text: [`Name: ${name}`, `Email: ${email}`, '', message].join('\n'),
    });
    if (!result.accepted.length) {
      return response.status(502).json({ error: 'Your message couldn’t be sent. Please try again.' });
    }
    return response.status(200).json({ sent: true });
  } catch (error) {
    console.error('Contact mail failed.', { code: error.code, responseCode: error.responseCode });
    return response.status(502).json({ error: 'Your message couldn’t be sent. Please try again.' });
  }
}
