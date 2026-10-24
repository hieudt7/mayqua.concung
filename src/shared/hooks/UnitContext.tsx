import { createContext, useContext, type ReactNode } from 'react';
import { useViewport } from './useViewport';

const UnitCtx = createContext(1);

/** One resize listener for the whole app; game graphics read the unit with `useUnit()` and scale their sizes by it. */
export function UnitProvider({ children }: { children: ReactNode }) {
  return <UnitCtx.Provider value={useViewport().unit}>{children}</UnitCtx.Provider>;
}
export const useUnit = () => useContext(UnitCtx);
