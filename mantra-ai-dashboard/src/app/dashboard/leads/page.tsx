'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Lead = {
  id: string;
  pipelineStage: string;
  leadScore: number;
  firstMessage: string | null;
  contact: {
    phone: string;
    displayName: string | null;
    customerType: string;
    tags: string[];
  };
};

const STAGES = [
  { id: 'new', label: 'Baru', color: 'border-blue-600/40 bg-blue-950/30' },
  { id: 'qualified', label: 'Hot', color: 'border-amber-600/40 bg-amber-950/30' },
  { id: 'proposal', label: 'Proposal', color: 'border-purple-600/40 bg-purple-950/30' },
  { id: 'won', label: 'Won', color: 'border-emerald-600/40 bg-emerald-950/30' },
  { id: 'lost', label: 'Lost', color: 'border-zinc-600/40 bg-[#f6f3f2]' },
];

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch('/api/leads');
    const data = await res.json();
    setLeads(data.leads || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 15000);
    return () => clearInterval(t);
  }, [load]);

  async function moveStage(id: string, stage: string) {
    await fetch('/api/leads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, pipelineStage: stage }),
    });
    await load();
  }

  if (loading) {
    return <p className="forge-subtitle text-sm">Memuat leads...</p>;
  }

  return (
    <div className="space-y-4 pb-4">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-[#1c1b1b]">Lead Tracking</h1>
        <p className="forge-subtitle text-sm mt-1">
          Auto-capture dari chat WA — geser stage dengan tap
        </p>
      </div>

      {/* Mobile: stacked by stage */}
      <div className="md:hidden space-y-4">
        {STAGES.map((stage) => {
          const items = leads.filter((l) => l.pipelineStage === stage.id);
          if (items.length === 0) return null;
          return (
            <div key={stage.id} className={cn('rounded-xl border p-3', stage.color)}>
              <h2 className="text-sm font-semibold text-[#1c1b1b] mb-2">
                {stage.label} ({items.length})
              </h2>
              <div className="space-y-2">
                {items.map((lead) => (
                  <LeadCard key={lead.id} lead={lead} onMove={moveStage} compact />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop: horizontal kanban */}
      <div className="hidden md:grid md:grid-cols-5 gap-3 min-h-[60vh]">
        {STAGES.map((stage) => {
          const items = leads.filter((l) => l.pipelineStage === stage.id);
          return (
            <div key={stage.id} className={cn('rounded-xl border p-3 flex flex-col', stage.color)}>
              <h2 className="text-sm font-semibold text-[#1c1b1b] mb-2 shrink-0">
                {stage.label}
                <span className="text-[#79747e] font-normal ml-1">({items.length})</span>
              </h2>
              <div className="flex-1 space-y-2 overflow-y-auto">
                {items.map((lead) => (
                  <LeadCard key={lead.id} lead={lead} onMove={moveStage} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {leads.length === 0 && (
        <p className="text-sm text-[#79747e] text-center py-12">
          Belum ada lead. Lead otomatis dibuat saat pesan WA masuk.
        </p>
      )}
    </div>
  );
}

function LeadCard({
  lead,
  onMove,
  compact,
}: {
  lead: Lead;
  onMove: (id: string, stage: string) => void;
  compact?: boolean;
}) {
  const nextStages = STAGES.filter((s) => s.id !== lead.pipelineStage).slice(0, compact ? 2 : 3);

  return (
    <div className="rounded-lg bg-white/80 border border-[#cac4d0] p-2.5 text-xs">
      <p className="font-medium text-[#1c1b1b] truncate">
        {lead.contact.displayName || lead.contact.phone}
      </p>
      <p className="text-[#79747e] truncate mt-0.5">{lead.firstMessage || '—'}</p>
      <div className="flex items-center gap-2 mt-2">
        <span className="text-[10px] bg-indigo-900 text-indigo-200 px-1.5 py-0.5 rounded">
          score {lead.leadScore}
        </span>
        {lead.contact.customerType === 'vip' && (
          <span className="text-[10px] bg-amber-900 text-amber-200 px-1.5 py-0.5 rounded">vip</span>
        )}
      </div>
      <div className="flex flex-wrap gap-1 mt-2">
        {nextStages.map((s) => (
          <Button
            key={s.id}
            size="sm"
            variant="outline"
            className="h-6 text-[10px] px-2"
            onClick={() => onMove(lead.id, s.id)}
          >
            → {s.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
