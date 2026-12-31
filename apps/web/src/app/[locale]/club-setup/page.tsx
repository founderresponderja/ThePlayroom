import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { db, clubs, eq } from '@playroom/db'
import { getCurrentUserByClerkId } from '@/lib/current-user'
import ClubSetupClient from './ClubSetupClient'

export default async function ClubSetupPage(props: { params: Promise<{ locale: string }> }) {
  const params = await props.params;
  const { userId } = await auth()
  if (!userId) redirect(`/${params.locale}/sign-in`)

  const user = await getCurrentUserByClerkId(userId)
  if (!user || user.accountType !== 'SWING_CLUB') {
    redirect(`/${params.locale}/dashboard`)
  }

  const existingClub = await db.query.clubs.findFirst({
    where: eq(clubs.ownerUserId, user.id),
  })

  return (
    <ClubSetupClient
      locale={params.locale}
      existingClub={
        existingClub
          ? {
              id: existingClub.id,
              name: existingClub.name,
              description: existingClub.description,
              address: existingClub.address,
            }
          : null
      }
    />
  )
}
