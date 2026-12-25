import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { SavingProvider } from '@/editing'
import { ToastProvider } from '@/ui'

export function Providers({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <SavingProvider>
        <ToastProvider>{children}</ToastProvider>
      </SavingProvider>
    </QueryClientProvider>
  )
}
