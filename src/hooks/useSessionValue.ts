import { useEffect, useState } from 'react'

// Route-specific controls keep their state while navigating between tools.
export function useSessionValue<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const saved = sessionStorage.getItem(key)
    return saved === null ? initial : JSON.parse(saved)
  })
  useEffect(() => {
    sessionStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  return [value, setValue] as const
}
