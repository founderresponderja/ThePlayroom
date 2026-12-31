import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { db, orders, eq, and } from '@playroom/db'
import { getCurrentUserByClerkId } from '@/lib/current-user'
import CheckoutClient from './CheckoutClient'

export default async function CheckoutPage(
  props: {
    params: Promise<{ locale: string }>
    searchParams: Promise<{ orderId?: string }>
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const { userId } = await auth()
  if (!userId) redirect(`/${params.locale}/sign-in`)

  const user = await getCurrentUserByClerkId(userId)
  if (!user) redirect(`/${params.locale}/sign-in`)

  if (!searchParams.orderId) redirect(`/${params.locale}/shop`)

  const order = await db.query.orders.findFirst({
    where: and(
      eq(orders.id, Number(searchParams.orderId)),
      eq(orders.buyerUserId, user.id),
    ),
  })
  if (!order || !order.paymentIntentId) redirect(`/${params.locale}/shop`)

  return (
    <CheckoutClient
      orderId={order.id}
      totalCents={order.totalCents}
      stripePublishableKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!}
      locale={params.locale}
    />
  )
}