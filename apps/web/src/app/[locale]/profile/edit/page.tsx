import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { db, photos, profiles, eq, and } from '@playroom/db'
import { getCurrentUserByClerkId } from '@/lib/current-user'
import ProfileEditor from './ProfileEditor'

export default async function ProfileEditPage(props: { params: Promise<{ locale: string }> }) {
  const params = await props.params;
  const { userId } = await auth()
  if (!userId) redirect(`/${params.locale}/sign-in`)

  const user = await getCurrentUserByClerkId(userId)
  if (!user) redirect(`/${params.locale}/sign-in`)

  const userPhotos = await db.query.photos.findMany({
    where: and(
      eq(photos.userId, user.id),
      eq(photos.csamScanStatus, 'clean'),
    ),
    orderBy: (p, { desc }) => [desc(p.createdAt)],
  })

  // Fixed: was erroneously using photos.userId — must use profiles.userId
  const profile = await db.query.profiles.findFirst({
    where: eq(profiles.userId, user.id),
  })

  return <ProfileEditor user={user} photos={userPhotos} profile={profile ?? null} />
}
