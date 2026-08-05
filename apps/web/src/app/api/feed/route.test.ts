import { beforeEach, describe, expect, it, vi } from 'vitest'

const controls = vi.hoisted(() => ({
  authUserId: 'clerk_1' as string | null,
  rateLimitAllowed: true,
}))

vi.mock('@/lib/auth', () => ({
  getValidClerkSession: vi.fn(async () => ({ userId: controls.authUserId })),
}))

vi.mock('@/lib/current-user', () => ({
  getCurrentUserByClerkId: vi.fn(async () => ({ id: 1, onboardingComplete: true, isVip: true })),
}))

vi.mock('@/lib/rate-limit-middleware', () => ({
  applyRateLimit: vi.fn(async () => {
    if (controls.rateLimitAllowed) {
      return { allowed: true, remaining: 59, resetTime: Date.now() + 3600_000 }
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

vi.mock('@/lib/feed-privacy', () => ({
  sanitizeFeedCandidate: vi.fn((candidate: unknown) => candidate),
  extractCoordinates: vi.fn(() => null),
}))

vi.mock('@/lib/matching', () => ({
  rankCandidates: vi.fn(() => []),
}))

vi.mock('@playroom/db', () => {
  const query = {
    quizResults: { findFirst: vi.fn(async () => null) },
    matches: { findMany: vi.fn(async () => []) },
    profiles: { findFirst: vi.fn(async () => null) },
    photos: {
      findFirst: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
    },
  }

  const selectChain = {
    from: () => ({
      leftJoin: () => ({
        where: () => ({
          orderBy: () => ({
            limit: async () => [],
          }),
        }),
      }),
    }),
  }

  return {
    db: {
      query,
      select: vi.fn(() => selectChain),
    },
    users: {
      id: { key: 'id' },
      displayName: { key: 'displayName' },
      accountType: { key: 'accountType' },
      verificationLevel: { key: 'verificationLevel' },
      isVip: { key: 'isVip' },
      onboardingComplete: { key: 'onboardingComplete' },
    },
    profiles: {
      userId: { key: 'userId' },
      bio: { key: 'bio' },
      interests: { key: 'interests' },
      preferences: { key: 'preferences' },
      approxLocation: { key: 'approxLocation' },
    },
    photos: {
      userId: { key: 'userId' },
      isPrimary: { key: 'isPrimary' },
      isPrivate: { key: 'isPrivate' },
      moderationStatus: { key: 'moderationStatus' },
      csamScanStatus: { key: 'csamScanStatus' },
    },
    matches: {
      userAId: { key: 'userAId' },
      userBId: { key: 'userBId' },
      createdAt: { key: 'createdAt' },
      status: { key: 'status' },
    },
    quizResults: {
      userId: { key: 'userId' },
      createdAt: { key: 'createdAt' },
    },
    moderationStatusEnum: { enumValues: ['pending', 'approved'] },
    eq: vi.fn((...args: unknown[]) => ({ op: 'eq', args })),
    and: vi.fn((...args: unknown[]) => ({ op: 'and', args })),
    ne: vi.fn((...args: unknown[]) => ({ op: 'ne', args })),
    notInArray: vi.fn((...args: unknown[]) => ({ op: 'notInArray', args })),
    isNotNull: vi.fn((...args: unknown[]) => ({ op: 'isNotNull', args })),
    gte: vi.fn((...args: unknown[]) => ({ op: 'gte', args })),
    desc: vi.fn((...args: unknown[]) => ({ op: 'desc', args })),
    sql: vi.fn((strings: TemplateStringsArray) => strings.join('')),
  }
})

import { GET } from './route'

describe('GET /api/feed rate limit', () => {
  beforeEach(() => {
    controls.authUserId = 'clerk_1'
    controls.rateLimitAllowed = true
  })

  it('returns 429 when feed rate limit is exceeded', async () => {
    controls.rateLimitAllowed = false

    const request = new Request('http://localhost/api/feed')
    const response = await GET(request as never)

    expect(response.status).toBe(429)
    await expect(response.json()).resolves.toMatchObject({ error: 'Rate limit exceeded' })
  })
})
