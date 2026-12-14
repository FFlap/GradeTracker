import { useEffect, useState, type ReactNode } from 'react'
import { SignInButton, UserButton, useUser } from '@clerk/clerk-react'
import { useLocation } from '@tanstack/react-router'
import { CloudCheck, LogIn } from 'lucide-react'
import { CloudWorkspace, LocalWorkspace, useWorkspace } from '@/hooks/useWorkspace'
import { hasAccountService } from '@/integrations/convex/provider'
import { Sidebar } from './Sidebar'
import { Button } from './ui/button'
import { HintProvider } from './ui/hint'

function WorkspaceStatus() {
  const { pathname } = useLocation()
  const { courses, local, saving, retry } = useWorkspace()
  const isScenario =
    pathname === '/gpa-calculator' ||
    pathname === '/final-exam' ||
    (!courses.length && (pathname === '/' || pathname.startsWith('/grade-calculator')))
  return (
    <>
      {retry && (
        <div className="error between mt-4" role="alert">
          Changes couldn’t be saved.
          <Button variant="outline" size="sm" onClick={retry}>
            Try again
          </Button>
        </div>
      )}
      {!isScenario && (
        <footer className="workspace-status">
          <span className="cluster" role="status">
            <CloudCheck className="icon" />
            {retry
              ? 'Unsaved changes'
              : local
                ? 'Saved in this browser'
                : saving
                  ? 'Saving…'
                  : 'All changes saved'}
          </span>
        </footer>
      )}
    </>
  )
}

function Shell({ children, account }: { children: ReactNode; account?: ReactNode }) {
  return (
    <div className="app-shell">
      <Sidebar account={account} />
      <main className="wrap flex flex-col">
        <WorkspaceStatus />
        {children}
      </main>
    </div>
  )
}

function Loading({ account }: { account?: ReactNode }) {
  const { pathname } = useLocation()
  const gradebook = pathname === '/' || pathname.startsWith('/grade-calculator')
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 9000)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="app-shell">
      <Sidebar account={account ?? <div className="skeleton h-9 w-20" />} />
      <main className="wrap page" aria-busy="true" aria-label="Loading workspace">
        {slow && (
          <div className="error between">
            Your account is taking longer than usual to load.
            <Button variant="outline" onClick={() => location.reload()}>
              Try again
            </Button>
          </div>
        )}
        {gradebook && (
          <div className="gradebook-bar">
            <div className="skeleton h-5 w-2/5 max-w-64" />
          </div>
        )}
        <div className="between">
          <div className="skeleton h-compact w-36" />
          {!gradebook && <div className="skeleton h-control w-28" />}
        </div>
        <div className="columns">
          {[1, 2].map((i) => (
            <div key={i} className="panel stack p-panel">
              {Array.from({ length: 8 }, (_, j) => (
                <div className="skeleton h-11" key={j} />
              ))}
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

function AccountLayout({ children }: { children: ReactNode }) {
  const { isLoaded, user } = useUser()
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    if (isLoaded) return
    const timer = setTimeout(() => setOffline(true), 5000)
    return () => clearTimeout(timer)
  }, [isLoaded])
  if (!isLoaded && !offline) return <Loading />
  if (!user)
    return (
      <LocalWorkspace>
        <Shell
          account={
            isLoaded ? (
              <SignInButton mode="modal">
                <Button variant="outline" size="sm" aria-label="Sign in" title="Sign in">
                  <LogIn />
                  <span>Sign in</span>
                </Button>
              </SignInButton>
            ) : (
              <Button
                variant="outline"
                size="sm"
                aria-label="Retry sign-in"
                title="Retry sign-in"
                onClick={() => location.reload()}
              >
                <LogIn />
                <span>Retry sign-in</span>
              </Button>
            )
          }
        >
          {children}
        </Shell>
      </LocalWorkspace>
    )
  const account = (
    <UserButton afterSignOutUrl="/" appearance={{ elements: { avatarBox: 'size-9' } }} />
  )
  return (
    <CloudWorkspace key={user.id} userId={user.id} fallback={<Loading account={account} />}>
      <Shell account={account}>{children}</Shell>
    </CloudWorkspace>
  )
}

export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <HintProvider delayDuration={450}>
      {hasAccountService ? (
        <AccountLayout>{children}</AccountLayout>
      ) : (
        <LocalWorkspace>
          <Shell>{children}</Shell>
        </LocalWorkspace>
      )}
    </HintProvider>
  )
}
