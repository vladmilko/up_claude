import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** `false` на сервере и при гидратации, затем `true`. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
