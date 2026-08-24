// TEMPORARY DIAGNOSTIC ENDPOINT — remove after confirming which database production uses.
// Added to investigate the "always first login" symptom (suspected 42703 on users insert).
// Returns schema shape only: no credentials, no connection strings, no user data.
import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { getAdminContext } from '@/lib/admin'
import { db } from '@playroom/db'
import { sql } from 'drizzle-orm'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function matchesDiagnosticToken(provided: string | null) {
  const expected = process.env.DB_FINGERPRINT_TOKEN
  if (!expected || !provided) return false

  const a = Buffer.from(provided, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  // timingSafeEqual throws on length mismatch, so guard before calling it.
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

// The DB-backed admin check depends on the very code path under investigation,
// so fall back to a dedicated throwaway token when it fails.
async function isAuthorized(request: Request) {
  try {
    const admin = await getAdminContext()
    if (admin.isAdmin) return true
  } catch (error) {
    console.error('[db-fingerprint] getAdminContext failed', { error })
  }

  return matchesDiagnosticToken(request.headers.get('x-diagnostic-token'))
}

async function scalar<T>(label: string, query: ReturnType<typeof sql>): Promise<T | null> {
  try {
    const rows = (await (db as any).execute(query)) as Array<Record<string, unknown>>
    return (rows?.[0]?.value as T) ?? null
  } catch (error) {
    console.error(`[db-fingerprint] ${label} failed`, { error })
    return null
  }
}

export async function GET(request: Request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const usersIdType = await scalar<string>(
    'usersIdType',
    sql`select data_type as value from information_schema.columns
        where table_schema = 'public' and table_name = 'users' and column_name = 'id'`
  )

  const hasDeletedBy = await scalar<boolean>(
    'hasDeletedBy',
    sql`select exists (
          select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'users' and column_name = 'deleted_by'
        ) as value`
  )

  const hasPublicKey = await scalar<boolean>(
    'hasPublicKey',
    sql`select exists (
          select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'users' and column_name = 'public_key'
        ) as value`
  )

  const hasPlayingWithNeon = await scalar<boolean>(
    'hasPlayingWithNeon',
    sql`select exists (
          select 1 from information_schema.tables
          where table_schema = 'public' and table_name = 'playing_with_neon'
        ) as value`
  )

  const usersRowCount = await scalar<string>('usersRowCount', sql`select count(*)::text as value from users`)

  const publicTableCount = await scalar<string>(
    'publicTableCount',
    sql`select count(*)::text as value from information_schema.tables
        where table_schema = 'public' and table_type = 'BASE TABLE'`
  )

  const migrationCount = await scalar<string>(
    'migrationCount',
    sql`select count(*)::text as value from drizzle.__drizzle_migrations`
  )

  return NextResponse.json({
    diagnostic: 'temporary',
    checkedAt: new Date().toISOString(),
    users: {
      idType: usersIdType,
      hasDeletedByColumn: hasDeletedBy,
      hasPublicKeyColumn: hasPublicKey,
      rowCount: usersRowCount === null ? null : Number(usersRowCount),
    },
    hasPlayingWithNeonTable: hasPlayingWithNeon,
    publicTableCount: publicTableCount === null ? null : Number(publicTableCount),
    drizzleMigrationCount: migrationCount === null ? null : Number(migrationCount),
  })
}
