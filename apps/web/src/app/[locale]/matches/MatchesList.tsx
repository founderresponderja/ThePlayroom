'use client'
import { BrandSymbol } from '../../../components/BrandSymbol'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

type MatchDetail = {
  matchId: number        // matches.id is serial (integer)
  matchedAt: string | null
  user: {
    id: number           // users.id is serial (integer)
    displayName: string | null
    accountType: string | null
    verificationLevel: string | null
    primaryPhoto: string | null
  }
}

export default function MatchesList({ locale }: { locale: string }) {
  const router = useRouter()
  const [matches, setMatches] = useState<MatchDetail[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadMatches = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/matches')
      if (!response.ok) {
        throw new Error('matches_request_failed')
      }
      const data = (await response.json()) as MatchDetail[]
      setMatches(data)
    } catch (caughtError) {
      setMatches([])
      if (caughtError instanceof TypeError) {
        setError('Falha de rede ao carregar os matches. Verifica a ligacao e tenta novamente.')
      } else {
        setError('Nao foi possivel carregar os matches neste momento. Tenta novamente.')
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    void loadMatches()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '1.5rem' }}>
      <div style={{ maxWidth: '480px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
          <button
            onClick={() => router.push(`/${locale}/feed`)}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.25rem' }}
          >←</button>
          <h1 style={{ color: 'var(--text)', fontSize: '1.25rem', fontWeight: 400 }}>💬 Os teus matches</h1>
        </div>

        {loading && <p style={{ color: 'var(--text-muted)' }}>A carregar...</p>}

        {!loading && error && (
          <div style={{ textAlign: 'center', padding: '2rem 0' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>⚠️</div>
            <p style={{ color: 'var(--text-muted)' }}>{error}</p>
            <button
              onClick={() => void loadMatches()}
              className="btn-primary"
              style={{ marginTop: '1rem', padding: '0.75rem 1.25rem' }}
            >
              Tentar novamente
            </button>
          </div>
        )}

        {!loading && !error && matches.length === 0 && (
          <div style={{ textAlign: 'center', padding: '3rem 0' }}>
            <div style={{ marginBottom: '1rem' }}><BrandSymbol size={48} /></div>
            <p style={{ color: 'var(--text-muted)' }}>Ainda não tens matches.</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.5rem' }}>Vai ao feed e dá likes!</p>
            <button
              onClick={() => router.push(`/${locale}/feed`)}
              className="btn-primary"
              style={{ marginTop: '1.5rem', padding: '0.875rem 1.5rem' }}
            >
              Ir para o feed
            </button>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {matches.map(match => (
            <div
              key={match.matchId}
              onClick={() => router.push(`/${locale}/messages/${match.user.id}`)}
              style={{
                display: 'flex', alignItems: 'center', gap: '1rem',
                background: 'var(--surface)', border: '1px solid var(--border)',
                borderRadius: '0.75rem', padding: '1rem', cursor: 'pointer',
              }}
            >
              {match.user.primaryPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={match.user.primaryPhoto}
                  alt={match.user.displayName ?? ''}
                  style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                />
              ) : (
                <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><BrandSymbol size={24} /></div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ color: 'var(--text)', fontWeight: 400 }}>{match.user.displayName ?? 'Anónimo'}</p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Match! Envia uma mensagem 💬</p>
              </div>
              <span style={{ color: 'var(--text-muted)', fontSize: '1.25rem' }}>›</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
