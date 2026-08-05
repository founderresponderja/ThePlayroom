import { and, db, eq, or, sql, userBlocks } from '@playroom/db'

export type BlockEdge = {
  blockerId: number
  blockedId: number
}

export type MatchStatusRecord = {
  userAId: number
  userBId: number
  status: string
}

export async function getBlockedUserIdsBidirectional(userId: number): Promise<number[]> {
  const rows = await (db as any).execute(sql`
    select blocked_id as "userId"
    from user_blocks
    where blocker_id = ${userId}
    union
    select blocker_id as "userId"
    from user_blocks
    where blocked_id = ${userId}
  `)

  return (rows ?? [])
    .map((row: any) => Number(row.userId))
    .filter((value: number) => Number.isInteger(value) && value > 0)
}

export async function areUsersBlockedEitherDirection(userAId: number, userBId: number): Promise<boolean> {
  const existing = await db.query.userBlocks.findFirst({
    where: or(
      and(eq(userBlocks.blockerId, userAId), eq(userBlocks.blockedId, userBId)),
      and(eq(userBlocks.blockerId, userBId), eq(userBlocks.blockedId, userAId)),
    ),
  })

  return Boolean(existing)
}

export function filterOutBlockedUserIds(candidateIds: number[], blockedIds: number[]): number[] {
  const blocked = new Set(blockedIds)
  return candidateIds.filter((id) => !blocked.has(id))
}

export function applyBlockedStatusToMatches(
  records: MatchStatusRecord[],
  blockerId: number,
  blockedId: number,
): MatchStatusRecord[] {
  return records.map((record) => {
    const isPair =
      (record.userAId === blockerId && record.userBId === blockedId) ||
      (record.userAId === blockedId && record.userBId === blockerId)

    if (!isPair) return record
    return { ...record, status: 'blocked' }
  })
}

export function canUsersMessage(blockEdges: BlockEdge[], userAId: number, userBId: number): boolean {
  const blocked = blockEdges.some(
    (edge) =>
      (edge.blockerId === userAId && edge.blockedId === userBId) ||
      (edge.blockerId === userBId && edge.blockedId === userAId),
  )

  return !blocked
}
