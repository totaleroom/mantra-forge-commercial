const allowedOrigins = [
  "https://mantraskill.web.id",
  "https://mantraskill.lovable.app",
  "https://id-preview--09dc0c8f-9c76-4ad5-b9bd-086702293b16.lovable.app",
  "https://09dc0c8f-9c76-4ad5-b9bd-086702293b16.lovableproject.com",
];

export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": allowedOrigins.includes(origin) ? origin : allowedOrigins[0],
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-hub-signature-256, x-signature, x-whatsapp-tenant",
  };
}
