import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// False during server render and hydration, true afterwards. Lets components
// read browser-only values (localStorage) without a hydration mismatch and
// without calling setState inside an effect.
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
