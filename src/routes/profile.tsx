import { createFileRoute } from '@tanstack/react-router'
import { SignInButton, UserProfile } from '@clerk/clerk-react'
import { hasAccountService } from '@/integrations/convex/provider'
import { useWorkspace } from '@/hooks/useWorkspace'
import { Button } from '@/components/ui/button'
import { PageHeading } from '@/components/ui/surfaces'

export const Route = createFileRoute('/profile')({ component: ProfilePage })
function ProfilePage() {
  const { local } = useWorkspace()
  return (
    <div className="page">
      <PageHeading title="Profile" />
      {local ? (
        <section className="panel empty">
          <p>Your guest courses are stored in this browser.</p>
          {hasAccountService && (
            <SignInButton mode="modal">
              <Button>Sign in</Button>
            </SignInButton>
          )}
        </section>
      ) : (
        <UserProfile routing="hash" />
      )}
    </div>
  )
}
