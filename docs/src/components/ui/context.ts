// Hands the instance of a root to the parts inside it, however deep they are.
import { AsyncLocalStorage } from 'node:async_hooks';

export function createContext<T>(root: string) {
    const storage = new AsyncLocalStorage<T>();
    return {
        /** Renders the slot of the root, with `value` for every part in it. */
        provide: (value: T, slot: () => Promise<string>) => storage.run(value, slot),
        /** The value of the closest root. */
        use(): T {
            const value = storage.getStore();
            if (!value) throw new Error(`This part has to be inside a <${root}>.`);
            return value;
        },
    };
}
