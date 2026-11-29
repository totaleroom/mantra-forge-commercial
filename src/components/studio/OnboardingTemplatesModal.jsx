import React from 'react';
import { Sparkles, MessageSquare, LayoutDashboard, Smartphone, Bot, ArrowRight, Check, Shield, Database } from 'lucide-react';
import StudioDialog from './ui/StudioDialog';

export const STARTER_TEMPLATES = [
  {
    id: 'whatsapp-crm',
    title: 'WhatsApp AI Omnichannel CRM',
    description: 'High-throughput customer lead qualification, automated multi-tenant chat sync via GOWA, and audit log tracking.',
    icon: MessageSquare,
    badge: 'Popular',
    prompt: 'Build a production-grade WhatsApp AI CRM inbox with Hono API, SQLite WAL persistence, Prisma schema, and real-time webhook lead intake for GOWA.',
    tags: ['whatsapp', 'crm', 'sqlite', 'auth'],
    stack: {
      scale: '1k–10k',
      appType: 'SaaS',
      db: 'SQLite + Prisma (WAL)',
      auth: 'Better-Auth (HMAC)',
    },
    rationale: 'Zero server lock contention with SQLite WAL, instantaneous query execution, and secure session management.'
  },
  {
    id: 'telemetry-saas',
    title: 'Modern Telemetry SaaS Dashboard',
    description: 'Real-time service health monitoring, streaming CPU/Memory diagnostics, error tracking, and Bento visual grid.',
    icon: LayoutDashboard,
    badge: 'B2B Standard',
    prompt: 'Build a high-performance modern telemetry SaaS dashboard with real-time health checks, SQLite WAL persistence, and Better-Auth HMAC session security.',
    tags: ['bento', 'auth', 'sqlite', 'telemetry'],
    stack: {
      scale: '10k+',
      appType: 'SaaS',
      db: 'SQLite + Prisma',
      auth: 'Better-Auth',
    },
    rationale: 'Clean bento grid, sub-10ms query speeds, and zero runtime dependencies for smooth multi-tenant deployment.'
  },
  {
    id: 'mobile-pwa',
    title: 'Mobile-First Offline PWA',
    description: 'Native gesture handling, offline queue synchronization, bottom navigation dock, and 60fps animations.',
    icon: Smartphone,
    badge: 'Mobile App',
    prompt: 'Build a mobile-first responsive PWA with offline IndexedDB queue, tactile haptic feedback, bottom dock navigation, and modern dark styling.',
    tags: ['pwa', 'mobile', 'offline', 'bento'],
    stack: {
      scale: '100–1k',
      appType: 'Mobile App',
      db: 'IndexedDB + SQLite Sync',
      auth: 'Session Cookies',
    },
    rationale: 'Instant mobile responsiveness, native app feel in mobile Safari and Chrome, and smooth offline capabilities.'
  },
  {
    id: 'ai-micro-app',
    title: 'AI-Native Semantic Micro App',
    description: 'Semantic vector search, streaming LLM inference, dynamic prompt engineering workbench, and token usage meter.',
    icon: Bot,
    badge: 'AI-Native',
    prompt: 'Build an AI-native semantic search micro app with streaming model responses, vector index query layer, and interactive prompt experimentation workbench.',
    tags: ['ai-native', 'vector', 'streaming'],
    stack: {
      scale: 'Prototype',
      appType: 'AI-Native (Web4)',
      db: 'Vector DB + SQLite',
      auth: 'API Key Bearer',
    },
    rationale: 'Fast vector similarity lookups, streaming response chunks without UI freezes, and lightweight architecture.'
  }
];

export default function OnboardingTemplatesModal({ isOpen, onClose, onSelectTemplate }) {
  return (
    <StudioDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Choose an Architecture Template or Start Fresh"
      subtitle="Learn how modern SaaS tech stacks align. Select a pre-configured architecture archetype below, or customize directly in the studio."
      icon={<Sparkles className="w-4 h-4" />}
      badge="Quick Start"
      maxWidth="max-w-4xl"
      footer={
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <span className="text-xs font-body-md text-secondary">
            Tip: Kamu bisa membuka daftar template kapan saja lewat menu Export / Templates di header.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-4 py-1.5 rounded-xl border border-museum-gray bg-surface-container-lowest hover:bg-surface-container text-xs font-body-md font-semibold cursor-pointer transition-colors"
          >
            Start with Blank Slate
          </button>
        </div>
      }
    >

        {/* 3-Step Guide Banner */}
        <div className="px-6 py-3 bg-primary/5 border-b border-museum-gray/60 flex items-center justify-between flex-wrap gap-3 text-xs font-body-md font-medium text-on-background">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center font-mono-code tabular-nums font-semibold text-[11px]">1</span>
            <span>Define Intent & Stack</span>
          </div>
          <span className="text-secondary/50 hidden sm:inline">→</span>
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-surface-container border border-museum-gray text-on-background flex items-center justify-center font-mono-code tabular-nums font-semibold text-[11px]">2</span>
            <span>Blueprint & Code</span>
          </div>
          <span className="text-secondary/50 hidden sm:inline">→</span>
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-surface-container border border-museum-gray text-on-background flex items-center justify-center font-mono-code tabular-nums font-semibold text-[11px]">3</span>
            <span>Sandbox & Export</span>
          </div>
        </div>

        {/* Templates Grid */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-4 product-scroll">
          {STARTER_TEMPLATES.map((tmpl) => {
            const IconComponent = tmpl.icon;
            return (
              <div
                key={tmpl.id}
                onClick={() => {
                  if (onSelectTemplate) onSelectTemplate(tmpl);
                  onClose();
                }}
                className="group p-5 rounded-2xl bg-surface-container-lowest border border-museum-gray hover:border-primary/50 hover:shadow-sm transition-colors cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                      <IconComponent className="w-5 h-5 text-primary" />
                    </div>
                    <span className="text-[11px] font-body-md font-medium px-2.5 py-0.5 rounded-full bg-surface-container text-secondary border border-museum-gray group-hover:border-primary/30 group-hover:text-primary transition-colors">
                      {tmpl.badge}
                    </span>
                  </div>

                  <h3 className="font-display-xl text-base font-bold text-on-background group-hover:text-primary transition-colors mb-1.5">
                    {tmpl.title}
                  </h3>
                  <p className="font-body-md text-xs text-secondary leading-relaxed mb-4">
                    {tmpl.description}
                  </p>

                  <div className="p-3 rounded-xl bg-surface-container/50 border border-museum-gray/70 space-y-1.5 text-xs font-body-md mb-3">
                    <div className="flex items-center justify-between text-secondary">
                      <span>Stack</span>
                      <span className="font-medium text-on-background">{tmpl.stack.db}</span>
                    </div>
                    <div className="flex items-center justify-between text-secondary">
                      <span>Auth</span>
                      <span className="font-medium text-on-background">{tmpl.stack.auth}</span>
                    </div>
                    <div className="flex items-center justify-between text-secondary">
                      <span>Target Scale</span>
                      <span className="font-mono-code tabular-nums font-medium text-primary">{tmpl.stack.scale}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-between gap-3 border-t border-museum-gray/50">
                  <span className="text-[11px] font-body-md text-secondary leading-relaxed line-clamp-2">
                    {tmpl.rationale}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-body-md font-semibold text-primary shrink-0">
                    <span>Pilih</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
    </StudioDialog>
  );
}
