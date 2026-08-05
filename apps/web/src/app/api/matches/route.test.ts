import { beforeEach, describe, expect, it, vi } from 'vitest'

const controls = vi.hoisted(() => ({
  authUserId: 'clerk_1' as string | null,
  rateLimitAllowed: true,
}))

vi.mock('@/lib/auth', () => ({
  getValidClerkSession: vi.fn(async () => ({ userId: controls.authUserId })),
}))

vi.mock('@/lib/current-user', () => ({
  ensureCurrentUserByClerkId: vi.fn(async () => ({ id: 1 })),
}))

vi.mock('@/lib/rate-limit-middleware', () => ({
  applyRateLimit: vi.fn(async () => {
    if (controls.rateLimitAllowed) {
      return { allowed: true, remaining: 99, resetTime: Date.now() + 3600_000 }
    }

    return {
      allowed: false,
      remaining: 0,
      resetTime: Date.now() + 60_000,
      response: new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' },
      }),
    }
  }),
}))

vi.mock('@/lib/user-blocks', () => ({
  getBlockedUserIdsBidirectional: vi.fn(async () => []),
}))

vi.mock('@playroom/db', () => {
  return {
    db: {
      query: {
        matches: {
          findMany: vi.fn(async () => []),
        },
        photos: {
          findFirst: vi.fn(async () => null),
        },
      },
      execute: vi.fn(async () => []),
    },
    users: { id: { key: 'id' } },
    matches: {
      userAId: { key: 'userAId' },
      userBId: { key: 'userBId' },
      status: { key: 'status' },
    },
    photos: {
      userId: { key: 'userId' },
      isPrimary: { key: 'isPrimary' },
      isPrivate: { key: 'isPrivate' },
      moderationStatus: { key: 'moderationStatus' },
      csamScanStatus: { key: 'csamScanStatus' },
    },
    moderationStatusEnum: { enumValues: ['pending', 'approved'] },
    eq: vi.fn((...args: unknown[]) => ({ op: 'eq', args })),
    and: vi.fn((...args: unknown[]) => ({ op: 'and', args })),
    or: vi.fn((...args: unknown[]) => ({ op: 'or', args })),
  }
})

vi.mock('drizzle-orm', () => ({
  sql: vi.fn((strings: TemplateStringsArray) => strings.join('')),
}))

import { GET } from './route'

describe('GET /api/matches rate limit', () => {
  beforeEach(() => {
    controls.authUserId = 'clerk_1'
    controls.rateLimitAllowed = true
  })

  it('returns 429 when matches read rate limit is exceeded', async () => {
    controls.rateLimitAllowed = false

    const request = new Request('http://localhost/api/matches')
    const response = await GET(request as never)

    expect(response.status).toBe(429)
    await expect(response.json()).resolves.toMatchObject({ error: 'Rate limit exceeded' })
  })
})
