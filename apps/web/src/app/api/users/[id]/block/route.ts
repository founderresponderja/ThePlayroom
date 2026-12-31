import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { and, db, eq, matches, or, userBlocks, users } from '@playroom/db'
import { ensureCurrentUserByClerkId } from '@/lib/current-user'

function parseTargetId(raw: string): number | null {
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed <= 0) return null
  return parsed
}

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const currentUser = await ensureCurrentUserByClerkId(userId)
  if (!currentUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const targetUserId = parseTargetId(params.id)
  if (!targetUserId) return NextResponse.json({ error: 'Invalid user id' }, { status: 400 })
  if (targetUserId === currentUser.id) {
    return NextResponse.json({ error: 'Cannot block yourself' }, { status: 400 })
  }

  const targetUser = await db.query.users.findFirst({
    where: eq(users.id, targetUserId),
  })
  if (!targetUser) return NextResponse.json({ error: 'Target user not found' }, { status: 404 })

  const body = (await req.json().catch(() => ({}))) as { reason?: string }
  const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim() : null

  const inserted = await db
    .insert(userBlocks)
    .values({
      blockerId: currentUser.id,
      blockedId: targetUserId,
      reason,
    })
    .onConflictDoNothing({
      target: [userBlocks.blockerId, userBlocks.blockedId],
    })
    .returning({ blockerId: userBlocks.blockerId })

  await db
    .update(matches)
    .set({ status: 'blocked' })
    .where(
      or(
        and(eq(matches.userAId, currentUser.id), eq(matches.userBId, targetUserId)),
        and(eq(matches.userAId, targetUserId), eq(matches.userBId, currentUser.id)),
      ),
    )

  return NextResponse.json({
    success: true,
    blocked: true,
    idempotent: inserted.length === 0,
  })
}

export async function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const currentUser = await ensureCurrentUserByClerkId(userId)
  if (!currentUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const targetUserId = parseTargetId(params.id)
  if (!targetUserId) return NextResponse.json({ error: 'Invalid user id' }, { status: 400 })

  await db
    .delete(userBlocks)
    .where(and(eq(userBlocks.blockerId, currentUser.id), eq(userBlocks.blockedId, targetUserId)))

  return NextResponse.json({ success: true, blocked: false })
}
