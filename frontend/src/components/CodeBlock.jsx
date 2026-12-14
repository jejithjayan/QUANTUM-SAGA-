import React, { useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'

export default function CodeBlock({ code, filename = 'quantum_program.py', title = 'Quantum Code (Python)' }) {
  const [copied, setCopied] = useState(false)

  if (!code) return null

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/x-python' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#ff00ff]/25 bg-[#0a0a10]">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#141420] px-4 py-2">
        <span className="font-mono text-xs font-medium text-[#ff00ff]">{title}</span>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-[11px] text-[#d6d6e6] transition hover:border-[#39ff14]/50 hover:text-[#39ff14]"
          >
            {copied ? <Check className="h-3 w-3 text-[#39ff14]" /> : <Copy className="h-3 w-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            onClick={handleDownload}
            className="flex items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-[11px] text-[#d6d6e6] transition hover:border-[#ff2d95]/50 hover:text-[#ff2d95]"
          >
            <Download className="h-3 w-3" />
            .py
          </button>
        </div>
      </div>
      <pre className="max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed text-[#f4f4f8]">
        <code>{code}</code>
      </pre>
    </div>
  )
}
