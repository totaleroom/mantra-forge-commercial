import { timingSafeEqual } from 'crypto';

export function verifyAdminCredentials(email: string, password: string): boolean {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@mantra.com';
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (!adminPassword) return false;
  const bufA = Buffer.from(email);
  const bufB = Buffer.from(adminEmail);
  const bufP = Buffer.from(password);
  const bufAP = Buffer.from(adminPassword);
  if (bufA.length !== bufB.length || bufP.length !== bufAP.length) return false;
  return timingSafeEqual(bufA, bufB) && timingSafeEqual(bufP, bufAP);
}
