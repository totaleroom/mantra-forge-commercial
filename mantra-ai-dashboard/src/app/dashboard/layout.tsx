'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  Inbox,
  Key,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Target,
  Users,
  X,
  Zap,
} from 'lucide-react';

const nav = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, mobile: true },
  { href: '/dashboard/inbox', label: 'Inbox', icon: Inbox, mobile: true },
  { href: '/dashboard/contacts', label: 'Kontak', icon: Users, mobile: false },
  { href: '/dashboard/leads', label: 'Leads', icon: Target, mobile: true },
  { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart3, mobile: false },
  { href: '/dashboard/bot', label: 'Bot', icon: Bot, mobile: false },
  { href: '/dashboard/quick-replies', label: 'Quick Reply', icon: MessageSquare, mobile: false },
  { href: '/dashboard/providers', label: 'BYOK', icon: Key, mobile: false },
  { href: '/dashboard/triggers', label: 'Triggers', icon: Zap, mobile: false },
  { href: '/dashboard/knowledge-base', label: 'KB', icon: BookOpen, mobile: false },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings, mobile: false },
];

const mobileNav = nav.filter((n) => n.mobile);

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isInbox = pathname.startsWith('/dashboard/inbox');
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex h-dvh bg-[#fcf9f8] overflow-hidden museum-grid">
      <aside className="hidden md:flex w-56 lg:w-60 border-r border-[#cac4d0] bg-white flex-col shrink-0">
        <div className="p-4 border-b border-[#cac4d0]">
          <p className="forge-eyebrow">Mantra</p>
          <h1 className="forge-title text-lg">AI Dashboard</h1>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto artifact-scroll">
          {nav.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2 rounded-[8px] text-sm font-medium transition-colors ${
                  active ? 'forge-nav-active' : 'text-[#444748] hover:bg-[#f6f3f2]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={() => void signOut({ callbackUrl: '/login' })}
          className="m-3 flex items-center gap-2 px-3 py-2 text-sm text-[#79747e] hover:text-[#1c1b1b]"
        >
          <LogOut className="w-4 h-4" /> Keluar
        </button>
      </aside>

      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <button type="button" className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
          <aside className="relative w-72 bg-white border-r border-[#cac4d0] h-full flex flex-col">
            <div className="p-4 border-b border-[#cac4d0] flex justify-between items-center">
              <span className="forge-title text-base">Menu</span>
              <button type="button" onClick={() => setMenuOpen(false)}>
                <X className="w-5 h-5 text-[#444748]" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {nav.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-3 rounded-[8px] text-sm text-[#444748] hover:bg-[#f6f3f2]"
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="md:hidden flex items-center gap-3 px-3 py-2 border-b border-[#cac4d0] bg-white/95 backdrop-blur shrink-0 h-14">
          <button type="button" onClick={() => setMenuOpen(true)}>
            <Menu className="w-5 h-5 text-[#1c1b1b]" />
          </button>
          <span className="font-semibold text-[#1c1b1b] text-sm truncate font-[family-name:var(--font-display)]">
            {nav.find((n) => pathname.startsWith(n.href) && n.href !== '/dashboard')?.label ||
              (pathname === '/dashboard' ? 'Overview' : 'Mantra AI')}
          </span>
        </header>

        <main className={`flex-1 overflow-hidden bg-[#fcf9f8] ${isInbox ? '' : 'overflow-y-auto'} ${!isInbox ? 'pb-16 md:pb-0' : ''}`}>
          <div className={isInbox ? 'h-full' : 'p-4 md:p-6 max-w-5xl mx-auto w-full'}>{children}</div>
        </main>

        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 flex border-t border-[#cac4d0] bg-white/95 backdrop-blur pb-safe">
          {mobileNav.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={`flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${
                  active ? 'text-[#ff4400]' : 'text-[#79747e]'
                }`}
              >
                <Icon className="w-5 h-5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
