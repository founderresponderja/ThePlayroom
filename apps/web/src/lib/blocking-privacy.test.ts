import { describe, expect, it } from 'vitest'
import { applyBlockedStatusToMatches, canUsersMessage, filterOutBlockedUserIds } from './user-blocks'
import { sanitizeFeedCandidate } from './feed-privacy'

describe('feed privacy and user blocking', () => {
  it('feed response does not expose latitude/longitude keys', () => {
    const candidate = {
      id: 42,
      displayName: 'Candidate',
      approxLocation: { lat: 38.7223, lng: -9.1393 },
      photoCount: 1,
    }

    const sanitized = sanitizeFeedCandidate(candidate, { lat: 38.7369, lng: -9.1427 })

    expect('approxLocation' in sanitized).toBe(false)
    expect('approxLat' in (sanitized as Record<string, unknown>)).toBe(false)
    expect('approxLng' in (sanitized as Record<string, unknown>)).toBe(false)
    expect('lat' in (sanitized as Record<string, unknown>)).toBe(false)
    expect('lng' in (sanitized as Record<string, unknown>)).toBe(false)
    expect(typeof sanitized.distanceKm === 'number' || sanitized.distanceKm === null).toBe(true)
  })

  it('blocked user does not appear in feed candidates', () => {
    const visible = filterOutBlockedUserIds([100, 101, 102], [101])
    expect(visible).toEqual([100, 102])
  })

  it('user who blocked me does not appear in my feed candidates', () => {
    const visible = filterOutBlockedUserIds([200, 201, 202], [200])
    expect(visible).toEqual([201, 202])
  })

  it('blocking someone sets their match status to blocked and prevents messaging', () => {
    const currentUserId = 11
    const otherUserId = 99

    const updatedMatches = applyBlockedStatusToMatches(
      [
        { userAId: currentUserId, userBId: otherUserId, status: 'matched' },
        { userAId: otherUserId, userBId: currentUserId, status: 'pending' },
        { userAId: currentUserId, userBId: 77, status: 'matched' },
      ],
      currentUserId,
      otherUserId,
    )

    expect(updatedMatches).toHaveLength(3)
    expect(updatedMatches[0]!.status).toBe('blocked')
    expect(updatedMatches[1]!.status).toBe('blocked')
    expect(updatedMatches[2]!.status).toBe('matched')

    expect(
      canUsersMessage([{ blockerId: currentUserId, blockedId: otherUserId }], currentUserId, otherUserId),
    ).toBe(false)
  })

  it('blocking is idempotent', () => {
    const base = [
      { userAId: 1, userBId: 2, status: 'matched' },
      { userAId: 2, userBId: 1, status: 'pending' },
    ]

    const once = applyBlockedStatusToMatches(base, 1, 2)
    const twice = applyBlockedStatusToMatches(once, 1, 2)

    expect(twice).toEqual(once)
  })
})
