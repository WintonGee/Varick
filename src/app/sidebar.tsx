'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: '◫' },
  { href: '/invoices', label: 'Invoices', icon: '⊞' },
  { href: '/approvals', label: 'Approvals', icon: '◎' },
  { href: '/eval', label: 'Eval', icon: '⊘' },
  { href: '/training', label: 'Training', icon: '⊕' },
  { href: '/shadow', label: 'Shadow', icon: '◑' },
]

function ModalControls() {
  const [status, setStatus] = useState<'unknown' | 'checking' | 'active' | 'inactive' | 'error'>('unknown')
  const [deploying, setDeploying] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const check = async () => {
    setStatus('checking')
    setMessage(null)
    try {
      const res = await fetch('/api/health', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'check' }) })
      const data = await res.json()
      setStatus(data.status === 'active' ? 'active' : data.status === 'not_configured' ? 'error' : 'inactive')
      if (data.status !== 'active') setMessage(data.detail?.slice(0, 50) ?? null)
    } catch {
      setStatus('error')
    }
  }

  const deploy = async () => {
    setDeploying(true)
    setMessage(null)
    try {
      const res = await fetch('/api/health', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'deploy' }) })
      const data = await res.json()
      setMessage(data.success ? 'Deployed' : 'Deploy failed')
      if (data.success) setStatus('active')
    } catch {
      setMessage('Deploy failed')
    }
    setDeploying(false)
  }

  const stop = async () => {
    setStopping(true)
    setMessage(null)
    try {
      await fetch('/api/health', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'stop' }) })
      setStatus('inactive')
      setMessage('Stopped')
    } catch {
      setMessage('Stop failed')
    }
    setStopping(false)
  }

  const statusColor = {
    unknown: 'bg-zinc-600',
    checking: 'bg-zinc-500 animate-pulse',
    active: 'bg-emerald-400',
    inactive: 'bg-red-400',
    error: 'bg-red-400',
  }

  const statusText = {
    unknown: 'Status unknown',
    checking: 'Pinging endpoint...',
    active: 'Endpoint live',
    inactive: 'Endpoint offline',
    error: 'Not configured',
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${statusColor[status]}`} />
        <span className="text-xs text-zinc-500">{statusText[status]}</span>
      </div>
      <div className="flex gap-1.5">
        <button
          onClick={check}
          disabled={status === 'checking'}
          className="flex-1 text-[10px] font-medium py-1.5 rounded-md bg-zinc-800/50 text-zinc-400 border border-zinc-700/30 hover:text-zinc-200 hover:border-zinc-600/40 transition-all disabled:opacity-40"
        >
          {status === 'checking' ? 'Checking...' : 'Check'}
        </button>
        <button
          onClick={deploy}
          disabled={deploying}
          className="flex-1 text-[10px] font-medium py-1.5 rounded-md bg-emerald-900/20 text-emerald-400 border border-emerald-700/30 hover:bg-emerald-900/30 transition-all disabled:opacity-40"
        >
          {deploying ? 'Deploying...' : 'Deploy'}
        </button>
        <button
          onClick={stop}
          disabled={stopping}
          className="flex-1 text-[10px] font-medium py-1.5 rounded-md bg-red-900/20 text-red-400 border border-red-700/30 hover:bg-red-900/30 transition-all disabled:opacity-40"
        >
          {stopping ? 'Stopping...' : 'Stop'}
        </button>
      </div>
      {message && <p className="text-[10px] text-zinc-600 truncate">{message}</p>}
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

      {/* Modal Controls */}
      <div className="px-4 py-4 border-t border-zinc-800/60">
        <p className="text-[10px] uppercase tracking-wider text-zinc-600 font-medium mb-2">Modal Inference</p>
        <ModalControls />
      </div>
    </aside>
  )
}
