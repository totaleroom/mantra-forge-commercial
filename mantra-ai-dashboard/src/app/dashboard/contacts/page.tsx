'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatRelativeTime } from '@/lib/utils';
import { Inbox, Users } from 'lucide-react';

type ContactRow = {
  id: string;
  phone: string;
  displayName: string | null;
  customerType: string;
  tags: string[];
  conversationCount: number;
  messageCount: number;
  updatedAt: string;
};

export default function ContactsPage() {
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/contacts')
      .then((r) => r.json())
      .then((d) => setContacts(d.contacts || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = contacts.filter((c) => {
    const q = query.toLowerCase();
    return (
      c.phone.includes(q) ||
      (c.displayName || '').toLowerCase().includes(q) ||
      c.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="forge-eyebrow">CRM</p>
        <h1 className="forge-title">Kontak</h1>
        <p className="forge-subtitle mt-1">
          Semua nomor yang pernah menghubungi via WhatsApp. Buka chat dari Inbox.
        </p>
      </div>

      <Input
        placeholder="Cari nomor, nama, tag..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="max-w-md"
      />

      {loading && <p className="forge-subtitle">Memuat kontak...</p>}

      {!loading && filtered.length === 0 && (
        <Card className="p-8 text-center">
          <Users className="w-10 h-10 mx-auto text-[#79747e] mb-3" />
          <p className="text-[#1c1b1b] font-medium">Belum ada kontak</p>
          <p className="forge-subtitle mt-1 text-sm">
            Kontak muncul otomatis saat ada pesan WA masuk ke GoWA device mantraskill.
          </p>
          <Link
            href="/dashboard/inbox"
            className="inline-flex mt-4 text-sm text-[#ff4400] hover:underline"
          >
            Buka Inbox →
          </Link>
        </Card>
      )}

      <div className="grid gap-2">
        {filtered.map((c) => (
          <Card key={c.id} className="p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium text-[#1c1b1b] truncate">
                {c.displayName || c.phone}
              </p>
              <p className="text-xs text-[#79747e]">{c.phone}</p>
              <div className="flex gap-1 mt-1 flex-wrap">
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#f0eded] text-[#444748]">
                  {c.customerType}
                </span>
                {c.tags.map((t) => (
                  <span
                    key={t}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-[rgba(255,68,0,0.1)] text-[#ff4400]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-[#79747e]">
                {c.conversationCount} chat · {c.messageCount} msg
              </p>
              <p className="text-[10px] text-[#79747e]">
                {formatRelativeTime(c.updatedAt)}
              </p>
              <Link
                href="/dashboard/inbox"
                className="inline-flex items-center gap-1 text-xs text-[#ff4400] mt-1 hover:underline"
              >
                <Inbox className="w-3 h-3" /> Inbox
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
