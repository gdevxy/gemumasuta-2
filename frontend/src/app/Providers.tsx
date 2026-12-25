import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { RemovalProvider, SavingProvider } from '@/editing'
import { ToastProvider } from '@/ui'

export function Providers({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <SavingProvider>
        <ToastProvider>
          <RemovalProvider>{children}</RemovalProvider>
        </ToastProvider>
      </SavingProvider>
    </QueryClientProvider>
  )
}
