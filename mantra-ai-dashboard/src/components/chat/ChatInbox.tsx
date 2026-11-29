'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CUSTOMER_TYPES, MEMORY_MODES } from '@/data/persona-presets';
import { cn, formatRelativeTime } from '@/lib/utils';
import { ArrowLeft, Bot, ChevronDown, Hand, RefreshCw, Send, Settings2, User } from 'lucide-react';

type ContactInfo = {
  id: string;
  phone: string;
  displayName: string | null;
  customerType: string;
  memoryMode: string;
  personaOverride: string | null;
  maxHistoryMessages: number | null;
  tokenBudgetDaily: number | null;
  notes: string | null;
  tags: string[];
};

type ConversationSummary = {
  id: string;
  jid: string;
  lastPreview: string | null;
  unreadCount: number;
  humanTakeover: boolean;
  automationMode: string;
  lastMessageAt: string;
  contact: ContactInfo;
};

type ConversationDetail = ConversationSummary & {
  messages: Array<{
    id: string;
    direction: string;
    senderType: string;
    body: string;
    status: string;
    createdAt: string;
  }>;
};

const POLL_MS = 8000;

export function ChatInbox() {
  const [list, setList] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [query, setQuery] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [contactDraft, setContactDraft] = useState<ContactInfo | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastMsgCount = useRef(0);

  const loadList = useCallback(async () => {
    const res = await fetch(`/api/conversations${query ? `?q=${encodeURIComponent(query)}` : ''}`);
    const data = await res.json();
    setList(data.conversations || []);
  }, [query]);

  const loadDetail = useCallback(async (id: string, quiet = false) => {
    const res = await fetch(`/api/conversations/${id}?limit=80`);
    const data = await res.json();
    if (!quiet || (data.conversation?.messages?.length ?? 0) !== lastMsgCount.current) {
      setDetail(data.conversation);
      lastMsgCount.current = data.conversation?.messages?.length ?? 0;
    }
    setSelectedId(id);
    if (data.conversation?.contact) {
      setContactDraft(data.conversation.contact);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (!selectedId) return;
    void loadDetail(selectedId);
    lastMsgCount.current = 0;
  }, [selectedId, loadDetail]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) return;
      void loadList();
      if (selectedId) void loadDetail(selectedId, true);
    };

    const tick = () => {
      if (document.hidden) return;
      void loadList();
      if (selectedId) void loadDetail(selectedId, true);
    };

    const t = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadList, loadDetail, selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detail?.messages?.length]);

  async function handleTakeover(active: boolean) {
    if (!selectedId) return;
    await fetch(`/api/conversations/${selectedId}/takeover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active }),
    });
    await loadDetail(selectedId);
    await loadList();
  }

  async function handleAutomationMode(mode: string) {
    if (!selectedId) return;
    await fetch(`/api/conversations/${selectedId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ automationMode: mode }),
    });
    await loadDetail(selectedId);
  }

  async function handleSaveContact() {
    if (!contactDraft) return;
    await fetch(`/api/contacts/${contactDraft.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(contactDraft),
    });
    if (selectedId) await loadDetail(selectedId);
    setShowSettings(false);
  }

  async function handleSend() {
    if (!selectedId || !reply.trim()) return;
    setSending(true);
    try {
      await fetch(`/api/conversations/${selectedId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: reply.trim() }),
      });
      setReply('');
      await loadDetail(selectedId);
      await loadList();
    } finally {
      setSending(false);
    }
  }

  const showList = !selectedId;
  const showDetail = !!selectedId;

  return (
    <div className="flex h-full min-h-0 border-t border-[#cac4d0] md:-m-6 md:border-t">
      {/* Thread list */}
      <aside
        className={cn(
          'flex flex-col bg-white border-r border-[#cac4d0] w-full md:w-80 lg:w-96 shrink-0',
          showDetail && 'hidden md:flex'
        )}
      >
        <div className="p-3 border-b border-[#cac4d0] space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[#1c1b1b]">Chats</h2>
            <button type="button" onClick={() => void loadList()} className="text-[#79747e] hover:text-[#ff4400] p-1">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <Input
            placeholder="Cari nomor / pesan..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void loadList()}
            className="h-9"
          />
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {list.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={cn(
                'w-full text-left px-3 py-3 border-b border-[#f0eded] hover:bg-[#f6f3f2] active:bg-[#f0eded] transition-colors',
                selectedId === c.id && 'bg-[rgba(255,68,0,0.06)] border-l-2 border-l-[#ff4400]'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#1c1b1b] truncate">
                  {c.contact.displayName || c.contact.phone}
                </span>
                <span className="text-[10px] text-[#79747e] shrink-0">
                  {formatRelativeTime(c.lastMessageAt)}
                </span>
              </div>
              <p className="text-xs text-[#79747e] truncate mt-1">{c.lastPreview || '—'}</p>
              <div className="flex gap-1 mt-1 flex-wrap">
                {c.unreadCount > 0 && (
                  <span className="text-[10px] bg-[#ff4400] text-white px-1.5 rounded-full">
                    {c.unreadCount}
                  </span>
                )}
                {c.humanTakeover && (
                  <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 rounded">human</span>
                )}
                {c.contact.customerType === 'vip' && (
                  <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 rounded">vip</span>
                )}
              </div>
            </button>
          ))}
          {list.length === 0 && (
            <p className="p-4 text-sm text-[#79747e]">Belum ada percakapan.</p>
          )}
        </div>
      </aside>

      {/* Detail pane */}
      <section
        className={cn(
          'flex-1 flex flex-col bg-[#fcf9f8] min-w-0',
          showList && 'hidden md:flex'
        )}
      >
        {!detail ? (
          <div className="flex-1 flex items-center justify-center text-[#79747e] text-sm p-4 text-center">
            Pilih chat untuk memantau
          </div>
        ) : (
          <>
            <header className="px-3 py-2 border-b border-[#cac4d0] bg-white shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="md:hidden p-1 text-[#79747e]"
                  onClick={() => {
                    setSelectedId(null);
                    setDetail(null);
                  }}
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-[#1c1b1b] text-sm truncate">
                    {detail.contact.displayName || detail.contact.phone}
                  </p>
                  <p className="text-[10px] text-[#79747e] truncate">{detail.jid}</p>
                </div>
                <button
                  type="button"
                  className="p-2 text-[#79747e] hover:text-[#ff4400]"
                  onClick={() => setShowSettings((v) => !v)}
                >
                  <Settings2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <select
                  className="h-8 flex-1 min-w-[120px] rounded-md border border-[#cac4d0] bg-white text-xs text-[#444748] px-2 forge-input"
                  value={detail.automationMode}
                  onChange={(e) => void handleAutomationMode(e.target.value)}
                >
                  <option value="inherit">Global</option>
                  <option value="auto">Auto AI</option>
                  <option value="off">Off</option>
                  <option value="delay">Delay</option>
                </select>
                {detail.humanTakeover ? (
                  <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => void handleTakeover(false)}>
                    <Bot className="w-3 h-3 mr-1" /> AI
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" className="h-8 text-xs" onClick={() => void handleTakeover(true)}>
                    <Hand className="w-3 h-3 mr-1" /> Takeover
                  </Button>
                )}
              </div>

              {showSettings && contactDraft && (
                <div className="mt-3 p-3 rounded-lg border border-[#cac4d0] bg-white space-y-3">
                  <p className="text-xs font-medium text-[#444748] flex items-center gap-1">
                    <ChevronDown className="w-3 h-3" /> Pengaturan konsumen
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px]">Tipe</Label>
                      <select
                        className="h-8 w-full rounded border border-[#cac4d0] bg-[#fcf9f8] text-xs px-2"
                        value={contactDraft.customerType}
                        onChange={(e) =>
                          setContactDraft({ ...contactDraft, customerType: e.target.value })
                        }
                      >
                        {CUSTOMER_TYPES.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px]">Memori</Label>
                      <select
                        className="h-8 w-full rounded border border-[#cac4d0] bg-[#fcf9f8] text-xs px-2"
                        value={contactDraft.memoryMode}
                        onChange={(e) =>
                          setContactDraft({ ...contactDraft, memoryMode: e.target.value })
                        }
                      >
                        <option value="inherit">Global</option>
                        {MEMORY_MODES.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                        <option value="off">Off</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px]">Persona override</Label>
                    <Textarea
                      rows={2}
                      className="text-xs"
                      placeholder="Kosongkan = pakai global"
                      value={contactDraft.personaOverride || ''}
                      onChange={(e) =>
                        setContactDraft({
                          ...contactDraft,
                          personaOverride: e.target.value || null,
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px]">Max history</Label>
                      <Input
                        type="number"
                        className="h-8 text-xs"
                        placeholder="global"
                        value={contactDraft.maxHistoryMessages ?? ''}
                        onChange={(e) =>
                          setContactDraft({
                            ...contactDraft,
                            maxHistoryMessages: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px]">Token/hari</Label>
                      <Input
                        type="number"
                        className="h-8 text-xs"
                        placeholder="global"
                        value={contactDraft.tokenBudgetDaily ?? ''}
                        onChange={(e) =>
                          setContactDraft({
                            ...contactDraft,
                            tokenBudgetDaily: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      />
                    </div>
                  </div>
                  <Button size="sm" className="w-full h-8" onClick={() => void handleSaveContact()}>
                    Simpan pengaturan
                  </Button>
                </div>
              )}
            </header>

            <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2">
              {detail.messages.map((m) => (
                <MessageBubble key={m.id} message={m} />
              ))}
              <div ref={bottomRef} />
            </div>

            <footer className="p-2 border-t border-[#cac4d0] flex gap-2 bg-white shrink-0 pb-safe">
              <Input
                placeholder={
                  detail.humanTakeover ? 'Balas sebagai human...' : 'Takeover dulu untuk balas manual'
                }
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                disabled={!detail.humanTakeover}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && void handleSend()}
                className="h-10"
              />
              <Button
                size="icon"
                className="h-10 w-10 shrink-0"
                onClick={() => void handleSend()}
                disabled={!detail.humanTakeover || sending || !reply.trim()}
              >
                <Send className="w-4 h-4" />
              </Button>
            </footer>
            {!detail.humanTakeover && (
              <p className="text-[10px] text-[#79747e] text-center pb-2 flex items-center justify-center gap-1 md:hidden">
                <User className="w-3 h-3" /> AI aktif — tap Takeover untuk balas manual
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
