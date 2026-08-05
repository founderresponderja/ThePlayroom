import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = vi.hoisted(() => ({
  users: [{ id: 1 }, { id: 2 }],
  matches: [] as Array<{ userAId: number; userBId: number; status: string; algo?: string }>,
}))

const controls = vi.hoisted(() => ({
  authUserId: 'clerk_1' as string | null,
  blocked: false,
  failForwardUpdate: false,
  rateLimitAllowed: true,
}))

const notifyUserMock = vi.hoisted(() => vi.fn(async () => undefined))

vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: controls.authUserId })),
}))

vi.mock('@playroom/db', () => {
  type Cond =
    | { type: 'eq'; key: string; value: unknown }
    | { type: 'and'; conditions: Cond[] }

  function deepClone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T
  }

  function matchCondition(condition: Cond | undefined, row: Record<string, unknown>): boolean {
    if (!condition) return true
    if (condition.type === 'eq') {
      return row[condition.key] === condition.value
    }
    return condition.conditions.every((item) => matchCondition(item, row))
  }

  function isForwardMatchUpdate(condition: Cond | undefined) {
    if (!condition || condition.type !== 'and') return false
    const conditions = condition.conditions
    return conditions.some((item) => item.type === 'eq' && item.key === 'userAId' && item.value === 1) &&
      conditions.some((item) => item.type === 'eq' && item.key === 'userBId' && item.value === 2)
  }

  function createTx(localState: typeof mockState) {
    return {
      query: {
        matches: {
          findFirst: async ({ where }: { where?: Cond }) =>
            localState.matches.find((row) => matchCondition(where, row as Record<string, unknown>)) ?? null,
        },
      },
      insert: () => ({
        values: async (value: { userAId: number; userBId: number; status: string; algo?: string }) => {
          localState.matches.push(value)
          return [value]
        },
      }),
      update: () => ({
        set: (setValues: Record<string, unknown>) => ({
          where: async (where: Cond) => {
            if (controls.failForwardUpdate && isForwardMatchUpdate(where)) {
              throw new Error('forced_update_failure')
            }

            let updatedRows = 0
            localState.matches = localState.matches.map((row) => {
              if (!matchCondition(where, row as Record<string, unknown>)) return row
              updatedRows += 1
              return { ...row, ...setValues }
            })

            return updatedRows
          },
        }),
      }),
    }
  }

  const users = { id: { key: 'id' } }
  const matches = {
    userAId: { key: 'userAId' },
    userBId: { key: 'userBId' },
    status: { key: 'status' },
  }

  const eq = (column: { key: string }, value: unknown): Cond => ({ type: 'eq', key: column.key, value })
  const and = (...conditions: Cond[]): Cond => ({ type: 'and', conditions })

  const db = {
    query: {
      users: {
        findFirst: async ({ where }: { where?: Cond; columns?: unknown }) =>
          mockState.users.find((row) => matchCondition(where, row as Record<string, unknown>)) ?? null,
      },
    },
    transaction: async <T>(callback: (tx: ReturnType<typeof createTx>) => Promise<T>) => {
      const localState = {
        users: deepClone(mockState.users),
        matches: deepClone(mockState.matches),
      }
      const tx = createTx(localState)
      const result = await callback(tx)
      mockState.users = localState.users
      mockState.matches = localState.matches
      return result
    },
  }

  return { db, users, matches, eq, and }
})

vi.mock('@/lib/current-user', () => ({
  ensureCurrentUserByClerkId: vi.fn(async () => ({ id: 1 })),
}))

vi.mock('@/lib/db-observability', () => ({
  withDbRetry: vi.fn(async (_operation: string, fn: () => Promise<unknown>) => fn()),
}))

const applyRateLimitMock = vi.hoisted(() => vi.fn(async () => ({ allowed: true })))

vi.mock('@/lib/rate-limit-middleware', () => ({
  applyRateLimit: applyRateLimitMock,
}))

vi.mock('@/lib/user-blocks', () => ({
  areUsersBlockedEitherDirection: vi.fn(async () => controls.blocked),
}))

vi.mock('@/lib/notifications', () => ({
  notifyUser: notifyUserMock,
}))

import { POST } from './route'

async function callPost(payload: { targetUserId: number; action: 'like' | 'pass' }) {
  const request = new Request('http://localhost/api/feed/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  return POST(request)
}

describe('POST /api/feed/action', () => {
  beforeEach(() => {
    controls.authUserId = 'clerk_1'
    controls.blocked = false
    controls.failForwardUpdate = false
    controls.rateLimitAllowed = true
    notifyUserMock.mockClear()
    applyRateLimitMock.mockReset()
    applyRateLimitMock.mockImplementation(async () => {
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
    })
    mockState.users = [{ id: 1 }, { id: 2 }]
    mockState.matches = []
  })

  it('uses FEED_ACTION key and returns 429 when exceeded', async () => {
    controls.rateLimitAllowed = false

    const response = await callPost({ targetUserId: 2, action: 'like' })

    expect(applyRateLimitMock).toHaveBeenCalledWith(1, 'FEED_ACTION')
    expect(response.status).toBe(429)
    await expect(response.json()).resolves.toMatchObject({ error: 'Rate limit exceeded' })
  })

  it('returns 400 for self-like', async () => {
    const response = await callPost({ targetUserId: 1, action: 'like' })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ error: 'Cannot interact with yourself' })
  })

  it('returns 404 when target user does not exist', async () => {
    const response = await callPost({ targetUserId: 999, action: 'like' })

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toMatchObject({ error: 'Target user not found' })
  })

  it('returns alreadyActioned=true on repeated action', async () => {
    mockState.matches = [{ userAId: 1, userBId: 2, status: 'pending', algo: 'random' }]

    const response = await callPost({ targetUserId: 2, action: 'like' })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      alreadyActioned: true,
    })
    expect(mockState.matches).toHaveLength(1)
  })

  it('mutual match update is atomic (both matched or none)', async () => {
    mockState.matches = [{ userAId: 2, userBId: 1, status: 'pending', algo: 'random' }]
    controls.failForwardUpdate = true

    await expect(callPost({ targetUserId: 2, action: 'like' })).rejects.toThrow('forced_update_failure')

    expect(mockState.matches).toEqual([{ userAId: 2, userBId: 1, status: 'pending', algo: 'random' }])
    expect(notifyUserMock).not.toHaveBeenCalled()
  })

  it('mutual match triggers notification', async () => {
    mockState.matches = [{ userAId: 2, userBId: 1, status: 'pending', algo: 'random' }]

    const response = await callPost({ targetUserId: 2, action: 'like' })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      success: true,
      isMutualMatch: true,
      alreadyActioned: false,
    })

    expect(mockState.matches).toEqual([
      { userAId: 2, userBId: 1, status: 'matched', algo: 'random' },
      { userAId: 1, userBId: 2, status: 'matched', algo: 'random' },
    ])
    expect(notifyUserMock).toHaveBeenCalledTimes(1)
    expect(notifyUserMock).toHaveBeenCalledWith(2, expect.objectContaining({ title: '🍍 Novo match!' }))
  })
})
