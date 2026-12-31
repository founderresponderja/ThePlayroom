import { redirect } from 'next/navigation'

interface SsoCallbackPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

function toQueryString(searchParams?: Record<string, string | string[] | undefined>) {
  if (!searchParams) return ''

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(searchParams)) {
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item)
    } else if (typeof value === 'string') {
      params.set(key, value)
    }
  }

  const query = params.toString()
  return query ? `?${query}` : ''
}

export default async function SsoCallbackPage(props: SsoCallbackPageProps) {
  const searchParams = await props.searchParams;
  redirect(`/pt/sso-callback${toQueryString(searchParams)}`)
}