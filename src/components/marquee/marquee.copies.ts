// The copies of a Marquee's content, shared by the component and its paint function. No Zag import.

/**
 * @internal
 *
 * Makes `count` contents of `contents`: the first one stays the original, the missing ones are
 * copies of it after the last, marked as Zag marks a copy, the extra ones are removed.
 */
export function fitCopies(contents: Element[], count: number): Element[] {
    const [first] = contents;
    if (!first) return contents;
    for (const el of contents.slice(count)) el.remove();
    const kept = contents.slice(0, count);
    for (let index = kept.length; index < count; index++) {
        const copy = first.cloneNode(true) as Element;
        copy.removeAttribute('id');
        copy.setAttribute('data-index', String(index));
        copy.setAttribute('data-clone', '');
        copy.setAttribute('aria-hidden', 'true');
        copy.setAttribute('role', 'presentation');
        kept.at(-1)!.after(copy);
        kept.push(copy);
    }
    return kept;
}

/** @internal How many contents fill the root: Zag's `multiplier` and the original. */
export function contentCount(autoFill: boolean, rootSize: number, contentSize: number): number {
    if (!autoFill || contentSize === 0) return 2;
    return (contentSize < rootSize ? Math.ceil(rootSize / contentSize) : 1) + 1;
}
