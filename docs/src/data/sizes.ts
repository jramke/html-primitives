import sizes from 'virtual:sizes';

const kB = (bytes: number) => `${Math.round(bytes / 1000)} kB`;

/** What a page with components without a machine loads. */
export const mountAllSize = kB(sizes.mountAll);
/** The part of every component's size that a page loads once. */
export const sharedSize = kB(sizes.shared);

/** A page with that component alone. `module` is what you import, e.g. `html-primitives/tabs`. */
export function sizeOf(module: string): string {
    return kB((sizes.components as Record<string, number>)[module.replace('html-primitives/', '')]);
}
