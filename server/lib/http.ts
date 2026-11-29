/** Standardized success envelope. */
export function ok(c: any, data: Record<string, any> = {}) {
  return c.json({ success: true, ...data });
}

/** Standardized failure envelope. */
export function fail(c: any, status: number, message: string) {
  return c.json({ error: message }, status);
}
