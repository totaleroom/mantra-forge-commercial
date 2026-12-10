import fs from 'fs';
import path from 'path';

const sessionUserMap = new Map<string, string>();

export function bindSessionUser(sessionId: string, userId: string): void {
  sessionUserMap.set(sessionId, userId);
}

export function unbindSession(sessionId: string): void {
  sessionUserMap.delete(sessionId);
}

export function getUserIdForSession(sessionId: string | undefined | null): string | undefined {
  if (!sessionId) return undefined;
  return sessionUserMap.get(sessionId);
}

function packFilePath(userId: string): string {
  const dir = path.join(process.cwd(), 'config');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, `active-pack.${userId}.json`);
}

export function saveActivePackForUser(userId: string, pack: any): void {
  fs.writeFileSync(packFilePath(userId), JSON.stringify(pack, null, 2), 'utf-8');
}

export function getActivePackForUser(userId: string): Record<string, any> | null {
  const fp = packFilePath(userId);
  if (!fs.existsSync(fp)) return null;
  try {
    return JSON.parse(fs.readFileSync(fp, 'utf-8'));
  } catch {
    return null;
  }
}

export function getActivePackForSession(
  sessionId: string | undefined | null
): Record<string, any> | null {
  const userId = getUserIdForSession(sessionId);
  if (!userId) return null;
  return getActivePackForUser(userId);
}
