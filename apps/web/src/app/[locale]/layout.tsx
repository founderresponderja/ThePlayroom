import type { ReactNode } from 'react'
import { ClerkProvider } from '@clerk/nextjs'
import type { AbstractIntlMessages } from 'next-intl'
import { NextIntlClientProvider } from 'next-intl'
import { redirect } from 'next/navigation'
import { Navbar } from '../../components/Navbar'
import { AgeGate } from '../../components/AgeGate'

const supportedLocales = ['pt', 'en', 'es'] as const
type SupportedLocale = (typeof supportedLocales)[number]

function isSupportedLocale(locale: string): locale is SupportedLocale {
  return (supportedLocales as readonly string[]).includes(locale)
}

export const metadata = {
  title: 'The Playroom',
  description: 'Matchmaking privado para o lifestyle.',
  icons: {
    icon: [
      { url: '/favicon.svg?v=20261121', type: 'image/svg+xml' },
      { url: '/favicon.ico?v=20261121', sizes: 'any' },
    ],
    apple: '/brand/pineapple-app-icon.png?v=20261121',
  },
  manifest: '/manifest.json',
}

interface LocaleLayoutProps {
  children: ReactNode
  params: Promise<{
    locale: string
  }>
}

export default async function LocaleLayout(props: LocaleLayoutProps) {
  const params = await props.params;

  const {
    children
  } = props;

  if (!isSupportedLocale(params.locale)) {
    redirect('/pt')
  }

  let messages: AbstractIntlMessages
  try {
    messages = (await import(`../../../messages/${params.locale}.json`)).default
  } catch {
    messages = (await import('../../../messages/pt.json')).default
  }

  return (
    <ClerkProvider
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
      signInUrl={`/${params.locale}/sign-in`}
      signUpUrl={`/${params.locale}/sign-up`}
    >
      <NextIntlClientProvider locale={params.locale} messages={messages}>
        <script
          dangerouslySetInnerHTML={{
            __html: `
            (function() {
              const saved = localStorage.getItem('theme');
              const theme = saved || 'dark';
              document.documentElement.setAttribute('data-theme', theme);
            })()
          `,
          }}
        />
        <Navbar locale={params.locale} />
        <main>{children}</main>
        <AgeGate />
      </NextIntlClientProvider>
    </ClerkProvider>
  )
}
