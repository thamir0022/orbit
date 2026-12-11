'use client'

import { ApiError } from '@orbit/http-client'
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { useState } from 'react'
import { toast } from 'sonner'

interface QueryProviderProps {
  children: React.ReactNode
}

function showRequestError(error: unknown) {
  if (error instanceof ApiError && error.type !== 'CANCELED') {
    toast.error(error.message, { id: error.message })
  }
}

export function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: showRequestError }),
        defaultOptions: {
          mutations: {
            onError: (error, _variables, _result, { meta }) => {
              if (!meta?.handlesError) showRequestError(error)
            },
          },
          queries: {
            gcTime: 1000 * 60 * 15, // 15 minutes
            staleTime: 1000 * 60 * 5, // 5 minutes

            refetchOnWindowFocus: false, // Prevents aggressive automatic background refetching
            retry: (attempt, error) =>
              attempt < 1 &&
              error instanceof ApiError &&
              (error.type === 'NETWORK' ||
                error.type === 'TIMEOUT' ||
                error.type === 'SERVER'),
          },
        },
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  )
}
