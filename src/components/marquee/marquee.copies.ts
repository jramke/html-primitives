// The contents of a Marquee as a list, shared by the component and the measuring script. No Zag import.

import type { Entry } from '../../core/repeat';

/** @internal The contents: the original and its copies, by index. */
export function contentEntries(count: number): Entry[] {
    return Array.from({ length: count }, (_, index) => ({
        part: 'content',
        index,
        args: { index },
    }));
}

/** @internal How many contents fill the root: Zag's `multiplier` and the original. */
export function contentCount(autoFill: boolean, rootSize: number, contentSize: number): number {
    if (!autoFill || contentSize === 0) return 2;
    return (contentSize < rootSize ? Math.ceil(rootSize / contentSize) : 1) + 1;
}
