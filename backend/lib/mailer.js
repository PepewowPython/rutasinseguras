// Envío de correo (recuperación de contraseña). Con SMTP_URL usa nodemailer; sin él, escribe el mensaje en el log.
import nodemailer from 'nodemailer';

let transporter = null;
if (process.env.SMTP_URL) transporter = nodemailer.createTransport(process.env.SMTP_URL);

export async function enviarCorreo({ to, subject, text }) {
  if (!transporter) {
    console.log(`[correo simulado] Para: ${to}\nAsunto: ${subject}\n${text}`);
    return false;
  }
  await transporter.sendMail({ from: process.env.MAIL_FROM || 'Rutas Inseguras <no-reply@rutasinseguras.local>', to, subject, text });
  return true;
}
