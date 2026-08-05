import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { db, matches, users, eq, and } from '@playroom/db'
import { notifyUser } from '@/lib/notifications'
import { ensureCurrentUserByClerkId } from '@/lib/current-user'
import { withDbRetry } from '@/lib/db-observability'
import { applyRateLimit } from '@/lib/rate-limit-middleware'
import { areUsersBlockedEitherDirection } from '@/lib/user-blocks'

export async function POST(req: Request) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const currentUser = await ensureCurrentUserByClerkId(userId)
  if (!currentUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const rateLimit = await applyRateLimit(currentUser.id, 'FEED_ACTION')
  if (!rateLimit.allowed) {
    return rateLimit.response ?? NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 })
  }

  // targetUserId is an integer (references users.id which is serial)
  const { targetUserId, action } = (await req.json()) as {
    targetUserId: number
    action: 'like' | 'pass'
  }

  if (!Number.isInteger(targetUserId) || !['like', 'pass'].includes(action)) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  if (targetUserId === currentUser.id) {
    return NextResponse.json({ error: 'Cannot interact with yourself' }, { status: 400 })
  }

  const targetUser = await withDbRetry('feedAction.findTargetUser', () =>
    db.query.users.findFirst({
      where: eq(users.id, targetUserId),
      columns: { id: true },
    })
  )

  if (!targetUser) {
    return NextResponse.json({ error: 'Target user not found' }, { status: 404 })
  }

  if (await areUsersBlockedEitherDirection(currentUser.id, targetUserId)) {
    return NextResponse.json({ error: 'Interaction unavailable' }, { status: 403 })
  }

  const result = await withDbRetry('feedAction.transaction', () =>
    db.transaction(async (tx) => {
      const existingAction = await tx.query.matches.findFirst({
        where: and(eq(matches.userAId, currentUser.id), eq(matches.userBId, targetUserId)),
      })

      if (existingAction) {
        return {
          isMutualMatch: existingAction.status === 'matched',
          alreadyActioned: true,
        }
      }

      await tx.insert(matches).values({
        userAId: currentUser.id,
        userBId: targetUserId,
        algo: 'random',
        status: action === 'like' ? 'pending' : 'rejected',
      })

      if (action !== 'like') {
        return { isMutualMatch: false, alreadyActioned: false }
      }

      const theyLikedUs = await tx.query.matches.findFirst({
        where: and(
          eq(matches.userAId, targetUserId),
          eq(matches.userBId, currentUser.id),
          eq(matches.status, 'pending'),
        ),
      })

      if (!theyLikedUs) {
        return { isMutualMatch: false, alreadyActioned: false }
      }

      await tx
        .update(matches)
        .set({ status: 'matched' })
        .where(and(eq(matches.userAId, currentUser.id), eq(matches.userBId, targetUserId)))

      await tx
        .update(matches)
        .set({ status: 'matched' })
        .where(and(eq(matches.userAId, targetUserId), eq(matches.userBId, currentUser.id)))

      return { isMutualMatch: true, alreadyActioned: false }
    })
  )

  if (result.isMutualMatch) {
    await notifyUser(Number(targetUserId), {
      title: '🍍 Novo match!',
      body: 'Tens um novo match no The Playroom',
      url: '/pt/matches',
    })
  }

  return NextResponse.json({ success: true, ...result })
}
