'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { MessageSquare, Users, Clock, BookOpen } from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils';

type Stats = {
  pending: number;
  repliedToday: number;
  contacts: number;
  kbCount: number;
  recent: Array<{
    id: string;
    jid: string;
    body: string;
    status: string;
    createdAt: string;
    contact?: { displayName: string | null; phone: string } | null;
  }>;
};

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/stats')
      .then((r) => r.json())
      .then(setStats)
      .catch(() => setError('Gagal memuat statistik'));
  }, []);

  const cards = [
    { label: 'Pending', value: stats?.pending ?? '—', icon: Clock, color: 'text-[#b45309]' },
    { label: 'Balas Hari Ini', value: stats?.repliedToday ?? '—', icon: MessageSquare, color: 'text-[#34a853]' },
    { label: 'Kontak', value: stats?.contacts ?? '—', icon: Users, color: 'text-[#ff4400]' },
    { label: 'Dokumen KB', value: stats?.kbCount ?? '—', icon: BookOpen, color: 'text-[#1a73e8]' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="forge-eyebrow">Dashboard</p>
          <h1 className="forge-title">Overview</h1>
          <p className="forge-subtitle mt-1">Monitor chatbot WhatsApp — terpisah dari Mantra Forge</p>
        </div>
        <Link
          href="/dashboard/bot"
          className="inline-flex h-9 items-center rounded-[8px] bg-[#ff4400] px-4 text-sm font-medium text-white hover:bg-[#e63d00]"
        >
          Atur Chatbot
        </Link>
      </div>

      {error && <p className="text-[#ea4335] text-sm">{error}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[#79747e] text-xs">{label}</p>
                <p className="text-2xl font-bold text-[#1c1b1b] mt-1">{value}</p>
              </div>
              <div className={`p-2 rounded-lg bg-[#f0eded] ${color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#1c1b1b]">Pesan Terbaru</h2>
          <Link href="/dashboard/inbox" className="text-xs text-[#ff4400] hover:underline">
            Lihat semua
          </Link>
        </div>
        <div className="space-y-3">
          {(stats?.recent || []).length === 0 && (
            <p className="text-sm text-[#79747e]">Belum ada pesan masuk.</p>
          )}
          {(stats?.recent || []).map((msg) => (
            <div
              key={msg.id}
              className="flex items-center justify-between py-2 border-b border-[#f0eded] last:border-0"
            >
              <div>
                <p className="text-sm text-[#1c1b1b] line-clamp-1">{msg.body}</p>
                <p className="text-xs text-[#79747e]">
                  {msg.contact?.phone || msg.jid} · {formatRelativeTime(msg.createdAt)}
                </p>
              </div>
              <span
                className={`text-xs px-2 py-1 rounded-full ${
                  msg.status === 'replied'
                    ? 'bg-green-50 text-[#34a853]'
                    : msg.status === 'pending'
                      ? 'bg-amber-50 text-[#b45309]'
                      : 'bg-[#f0eded] text-[#444748]'
                }`}
              >
                {msg.status}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
