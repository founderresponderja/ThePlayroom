import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { db, eq, userBlocks, users } from '@playroom/db'
import { ensureCurrentUserByClerkId } from '@/lib/current-user'

export async function GET() {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const currentUser = await ensureCurrentUserByClerkId(userId)
  if (!currentUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const rows = await db
    .select({
      blockedId: userBlocks.blockedId,
      reason: userBlocks.reason,
      createdAt: userBlocks.createdAt,
      displayName: users.displayName,
    })
    .from(userBlocks)
    .innerJoin(users, eq(users.id, userBlocks.blockedId))
    .where(eq(userBlocks.blockerId, currentUser.id))

  return NextResponse.json(rows)
}
