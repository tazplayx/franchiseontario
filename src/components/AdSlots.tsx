'use client'
import { createContext, useContext } from 'react'

/** Which ad locations are switched on. Comes from the server, so a switched-off space never flashes up or moves the page. */
const AdSlots = createContext<Record<string, boolean>>({})

export function AdSlotsProvider({ slots, children }: { slots: Record<string, boolean>; children: React.ReactNode }) {
  return <AdSlots.Provider value={slots}>{children}</AdSlots.Provider>
}

export function useAdSlotOn(id: string): boolean {
  return useContext(AdSlots)[id] !== false
}
