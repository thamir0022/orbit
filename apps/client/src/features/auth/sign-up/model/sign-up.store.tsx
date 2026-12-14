'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'

interface SignUpState {
  currentStep: number
  email: string | null
  registrationToken: string
  // Actions
  nextStep: () => void
  prevStep: () => void
  setEmail: (email: string) => void
  setRegistrationToken: (token: string) => void
  reset: () => void
}

const initialState = { currentStep: 1, email: null, registrationToken: '' }
const SignUpContext = createContext<StoreApi<SignUpState> | null>(null)

export function SignUpProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() =>
    createStore<SignUpState>((set) => ({
      ...initialState,
      nextStep: () => set((state) => ({ currentStep: state.currentStep + 1 })),
      prevStep: () =>
        set((state) => ({ currentStep: Math.max(1, state.currentStep - 1) })),
      setEmail: (email) => set({ email }),
      setRegistrationToken: (registrationToken) => set({ registrationToken }),
      reset: () => set(initialState),
    }))
  )
  return (
    <SignUpContext.Provider value={store}>{children}</SignUpContext.Provider>
  )
}

export function useSignUpStore<T>(select: (state: SignUpState) => T) {
  const store = useContext(SignUpContext)
  if (!store) throw new Error('SignUpProvider is required.')
  return useStore(store, select)
}
