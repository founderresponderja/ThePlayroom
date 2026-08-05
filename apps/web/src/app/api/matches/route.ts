import { NextRequest, NextResponse } from 'next/server'
import { db, users, matches, photos, moderationStatusEnum, eq, and, or } from '@playroom/db'
import { getValidClerkSession } from '@/lib/auth'
import { sql } from 'drizzle-orm'
import { ensureCurrentUserByClerkId } from '@/lib/current-user'
import { getBlockedUserIdsBidirectional } from '@/lib/user-blocks'
import { applyRateLimit } from '@/lib/rate-limit-middleware'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { userId } = await getValidClerkSession(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const currentUser = await ensureCurrentUserByClerkId(userId)
  if (!currentUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const rateLimit = await applyRateLimit(currentUser.id, 'MATCHES_READ')
  if (!rateLimit.allowed) {
    return rateLimit.response ?? NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 })
  }

  const mutualMatches = await db.query.matches.findMany({
    where: and(
      or(
        eq(matches.userAId, currentUser.id),
        eq(matches.userBId, currentUser.id),
      ),
      eq(matches.status, 'matched'),
    ),
  })

  const blockedIds = new Set(await getBlockedUserIdsBidirectional(currentUser.id))
  const visibleMatches = mutualMatches.filter((match) => {
    const otherUserId = match.userAId === currentUser.id ? match.userBId : match.userAId
    return !blockedIds.has(otherUserId)
  })

  const matchDetails = await Promise.all(
    visibleMatches.map(async match => {
      const otherUserId = match.userAId === currentUser.id ? match.userBId : match.userAId

      const otherUserResult = await (db as any).execute(sql`
        select
          id,
          display_name as "displayName",
          account_type as "accountType",
          verification_level as "verificationLevel"
        from users
        where id = ${otherUserId}
        limit 1
      `)
      const otherUser = otherUserResult?.[0] as {
        id: number
        displayName: string | null
        accountType: string | null
        verificationLevel: string | null
      } | undefined

      const primaryPhoto = await db.query.photos.findFirst({
        where: and(
          eq(photos.userId, otherUserId),
          eq(photos.isPrimary, true),
          eq(photos.isPrivate, false),
          eq(photos.moderationStatus, moderationStatusEnum.enumValues[1]),
          eq(photos.csamScanStatus, 'clean'),
        ),
      })

      return {
        matchId: match.id,
        matchedAt: match.createdAt, // now exists after schema update
        user: {
          id: otherUserId,
          displayName: otherUser?.displayName ?? null,
          accountType: otherUser?.accountType ?? null,
          verificationLevel: otherUser?.verificationLevel ?? null,
          primaryPhoto: primaryPhoto?.url ?? null,
        },
      }
    }),
  )

  return NextResponse.json(matchDetails)
}
