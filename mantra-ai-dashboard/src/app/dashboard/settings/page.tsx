import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function SettingsPage() {
  const envHints = [
    { key: 'DATABASE_URL', desc: 'PostgreSQL connection string' },
    { key: 'GOWA_BASE_URL', desc: 'GoWA REST endpoint (default http://127.0.0.1:3080)' },
    { key: 'GOWA_BASIC_AUTH', desc: 'Basic auth user:password untuk GoWA' },
    { key: 'GOWA_DEVICE_ID', desc: 'Tenant device ID, mis. mantraskill' },
    { key: 'GOWA_WEBHOOK_SECRET', desc: 'HMAC secret untuk verifikasi webhook' },
    { key: 'HERMES_INTERNAL_TOKEN', desc: 'Token untuk API /api/hermes/*' },
    { key: 'OPENAI_API_KEY', desc: 'BYOK — untuk embedding & chat' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1c1b1b]">Settings</h1>
        <p className="forge-subtitle text-sm mt-1">
          Environment variables dikonfigurasi di server (.env.local)
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Environment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {envHints.map(({ key, desc }) => (
            <div key={key} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
              <code className="text-xs text-[#ff4400] shrink-0">{key}</code>
              <span className="text-sm forge-subtitle">{desc}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Hermes Integration</CardTitle>
        </CardHeader>
        <CardContent className="text-sm forge-subtitle space-y-2">
          <p>Poll pesan pending setiap 30 detik:</p>
          <pre className="bg-white border border-[#cac4d0] rounded-lg p-3 text-xs overflow-x-auto text-[#444748]">
{`GET  /api/hermes/health
GET  /api/hermes/pending
POST /api/hermes/process/:inboundId
Authorization: Bearer $HERMES_INTERNAL_TOKEN`}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
