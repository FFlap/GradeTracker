import { ClerkProvider, useAuth } from '@clerk/clerk-react'
import { ConvexProviderWithClerk } from 'convex/react-clerk'
import { ConvexReactClient } from 'convex/react'
import type { ReactNode } from 'react'

const url = import.meta.env.VITE_CONVEX_URL
const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
const client = url && key ? new ConvexReactClient(url) : null
export const hasAccountService = Boolean(client)

export default function AppConvexProvider({ children }: { children: ReactNode }) {
  if (!client) return children
  return (
    <ClerkProvider
      publishableKey={key}
      appearance={{
        variables: {
          colorPrimary: 'var(--color-primary)',
          fontFamily: 'var(--font-sans)',
          borderRadius: 'var(--radius-sm)',
        },
      }}
    >
      <ConvexProviderWithClerk client={client} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  )
}
