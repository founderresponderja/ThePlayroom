import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import KinkTest from './KinkTest'

export default async function KinkTestPage(
  props: {
    params: Promise<{ locale: string }>
  }
) {
  const params = await props.params;
  const { userId } = await auth()
  if (!userId) redirect(`/${params.locale}/sign-in`)

  return <KinkTest />
}
