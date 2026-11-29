'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Summary = {
  tokensToday: number;
  repliedCount: number;
  handoffCount: number;
  avgResponseMs: number;
  leadsByStage: Array<{ pipelineStage: string; _count: { id: number } }>;
  topKeywords: Array<{ word: string; score: number }>;
};

export default function AnalyticsPage() {
  const [data, setData] = useState<Summary | null>(null);

  useEffect(() => {
    void fetch('/api/analytics')
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData(null));
  }, []);

  if (!data) {
    return <p className="text-[#79747e] text-sm">Memuat analytics...</p>;
  }

  return (
    <div className="space-y-6 pb-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="forge-eyebrow">Phase 4</p>
          <h1 className="forge-title">Analytics</h1>
          <p className="forge-subtitle mt-1">7 hari terakhir — token, response time, konversi</p>
        </div>
        <a
          href="/api/leads/export"
          className="inline-flex h-9 items-center px-4 rounded-[8px] border border-[#cac4d0] bg-white text-sm font-semibold text-[#444748] hover:bg-[#f6f3f2]"
        >
          Export Leads CSV
        </a>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Token hari ini', value: data.tokensToday.toLocaleString() },
          { label: 'Balasan AI', value: data.repliedCount },
          { label: 'Handoff', value: data.handoffCount },
          { label: 'Avg response', value: `${Math.round(data.avgResponseMs)}ms` },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-xs text-[#79747e] uppercase tracking-wide">{s.label}</p>
            <p className="text-2xl font-bold text-[#1c1b1b] mt-1 font-[family-name:var(--font-display)]">
              {s.value}
            </p>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Pipeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.leadsByStage.map((row) => (
              <div key={row.pipelineStage} className="flex justify-between text-sm">
                <span className="capitalize text-[#444748]">{row.pipelineStage}</span>
                <span className="forge-badge">{row._count.id}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Top Keywords (lead score)</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {data.topKeywords.map((k) => (
              <span key={k.word} className="forge-badge">
                {k.word} · {k.score}
              </span>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="p-4">
        <p className="text-sm text-[#444748]">
          MCP tools untuk Hermes: <code className="text-xs bg-[#f6f3f2] px-1 rounded">POST /api/mcp</code>{' '}
          dengan Bearer HERMES_INTERNAL_TOKEN — tools: get_bot_config, search_kb, list_leads,
          update_lead_stage.
        </p>
      </Card>
    </div>
  );
}
