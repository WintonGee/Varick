'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: '◫' },
  { href: '/invoices', label: 'Invoices', icon: '⊞' },
  { href: '/approvals', label: 'Approvals', icon: '◎' },
  { href: '/eval', label: 'Eval', icon: '⊘' },
  { href: '/training', label: 'Training', icon: '⊕' },
  { href: '/shadow', label: 'Shadow', icon: '◑' },
]

function ModalStatus() {
  const [status, setStatus] = useState<'checking' | 'active' | 'inactive'>('checking')

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/api/process', { method: 'OPTIONS' }).catch(() => null)
        // Just check if the env var is set by hitting our own API
        const envCheck = await fetch('/api/health').catch(() => null)
        setStatus(envCheck?.ok ? 'active' : 'inactive')
      } catch {
        setStatus('inactive')
      }
    }
    check()
  }, [])

  return (
    <div className="flex items-center gap-2">
      <div className={`w-2 h-2 rounded-full ${
        status === 'checking' ? 'bg-zinc-500 animate-pulse' :
        status === 'active' ? 'bg-emerald-400 animate-pulse' :
        'bg-zinc-600'
      }`} />
      <span className="text-xs text-zinc-500">
        {status === 'checking' ? 'Checking...' :
         status === 'active' ? 'Modal endpoint configured' :
         'Modal not configured'}
      </span>
    </div>
  )
}

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-[oklch(0.10_0.005_260)] border-r border-zinc-800/60 flex flex-col z-50">
      {/* Brand */}
      <div className="px-6 py-6 border-b border-zinc-800/60">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center">
            <span className="text-amber-400 font-bold text-sm font-mono">V</span>
          </div>
          <div>
            <h1 className="text-sm font-semibold text-zinc-100 tracking-tight">Varick</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-medium">AP Automation</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(item => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <span className="text-base opacity-70">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-zinc-800/60 space-y-2">
        <ModalStatus />
      </div>
    </aside>
  )
}
