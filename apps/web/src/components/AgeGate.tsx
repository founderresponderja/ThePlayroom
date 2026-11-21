'use client'
import { BrandSymbol } from './BrandSymbol'
import { useEffect, useState } from 'react'

export function AgeGate() {
  const [mounted, setMounted] = useState(false)
  const [verified, setVerified] = useState(true)

  useEffect(() => {
    setMounted(true)
    const isVerified = localStorage.getItem('age-verified') === 'true'
    setVerified(isVerified)
  }, [])

  const confirm = () => {
    localStorage.setItem('age-verified', 'true')
    setVerified(true)
  }

  const deny = () => {
    window.location.href = 'https://www.google.com'
  }

  if (!mounted || verified) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-4 py-8 text-white">
      <div className="w-full max-w-xl rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
        <div className="mb-6 flex justify-center"><BrandSymbol size={72} /></div>
        <h2 className="mb-4 text-3xl">Tens 18 anos ou mais?</h2>
        <p className="mb-8 text-[var(--text-muted)]">The Playroom é uma plataforma exclusiva para adultos.</p>
        <div className="flex flex-col gap-4 sm:flex-row sm:justify-center">
          <button className="btn-primary w-full sm:w-auto" onClick={confirm}>
            Sim, tenho 18+
          </button>
          <button className="btn-outline w-full sm:w-auto" onClick={deny}>
            Não, sair
          </button>
        </div>
      </div>
    </div>
  )
}
