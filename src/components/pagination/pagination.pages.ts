// The list of pages, shared by the component and its paint function, without Zag.

/** A page Zag shows, or an ellipsis between pages. */
export type Page = { type: 'page'; value: number } | { type: 'ellipsis' };

/** An element of the list: the part, and the direct child of the list that holds it. */
export interface Unit {
    el: Element;
    unit: Element;
}

/** The direct child of the list that holds the part, the part itself without a wrapper. */
export function unitOf(el: Element, list: Element): Unit {
    let unit = el;
    while (unit.parentElement && unit.parentElement !== list) unit = unit.parentElement;
    return { el, unit };
}

/**
 * Puts one element per page into the list, where the templates are. The elements of pages still
 * shown stay, new ones come from `clone`, the others leave.
 */
export function placePages(
    list: Element,
    pages: Page[],
    current: { items: Element[]; ellipses: Element[] },
    clone: (part: 'item' | 'ellipsis', page?: number) => Unit | undefined,
    templates: { item: HTMLTemplateElement; ellipsis?: HTMLTemplateElement | null }
): void {
    const items = new Map(
        current.items.map(el => [Number(el.getAttribute('data-value')), unitOf(el, list)])
    );
    const ellipses = current.ellipses.map(el => unitOf(el, list));

    const units: Element[] = [];
    pages.forEach((page, index) => {
        if (page.type === 'page') {
            const entry = items.get(page.value) ?? clone('item', page.value);
            items.delete(page.value);
            if (entry) units.push(entry.unit);
            return;
        }
        // without an ellipsis template, the list leaves the ellipses out
        const entry = ellipses.shift() ?? (templates.ellipsis ? clone('ellipsis') : undefined);
        if (!entry) return;
        entry.el.setAttribute('data-index', String(index));
        units.push(entry.unit);
    });
    [...items.values(), ...ellipses].forEach(({ unit }) => unit.remove());

    // in order, before the first template, moving only what is not in place already
    const { item, ellipsis } = templates;
    const anchor =
        ellipsis?.parentElement === list &&
        ellipsis.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING
            ? ellipsis
            : item;
    let cursor: Element | null = [...list.children].find(child => units.includes(child)) ?? anchor;
    for (const unit of units) {
        if (unit === cursor) cursor = cursor.nextElementSibling;
        else if (cursor) cursor.before(unit);
        else list.append(unit);
    }
}

const range = (start: number, end: number) =>
    Array.from({ length: end - start + 1 }, (_, index) => index + start);

/** Zag's getTransformedRange(): the pages it shows around `page`. */
export function getPages(
    page: number,
    totalPages: number,
    siblingCount: number,
    boundaryCount: number
): Page[] {
    if (totalPages <= 0) return [];
    if (totalPages === 1) return [{ type: 'page', value: 1 }];
    const ELLIPSIS = 'ellipsis' as const;
    const left = Math.max(page - siblingCount, 1);
    const right = Math.min(page + siblingCount, totalPages);
    const shown = Math.min(siblingCount * 2 + 3 + boundaryCount * 2, totalPages);
    const pages: Array<number | typeof ELLIPSIS> = [];
    if (totalPages <= shown) pages.push(...range(1, totalPages));
    else {
        const itemCount = shown - 1 - boundaryCount;
        const leftEllipsis = left > 1 + boundaryCount + 1 && Math.abs(left - 1) > boundaryCount + 1;
        const rightEllipsis =
            right < totalPages - boundaryCount - 1 &&
            Math.abs(totalPages - right) > boundaryCount + 1;
        const end = range(totalPages - boundaryCount + 1, totalPages);
        if (!leftEllipsis && rightEllipsis) pages.push(...range(1, itemCount), ELLIPSIS, ...end);
        else if (leftEllipsis && !rightEllipsis) {
            pages.push(...range(1, boundaryCount), ELLIPSIS);
            pages.push(...range(totalPages - itemCount + 1, totalPages));
        } else if (leftEllipsis && rightEllipsis) {
            pages.push(
                ...range(1, boundaryCount),
                ELLIPSIS,
                ...range(left, right),
                ELLIPSIS,
                ...end
            );
        } else pages.push(...range(1, totalPages));
    }
    // an ellipsis for one page is that page
    for (let i = 0; i < pages.length; i++) {
        if (pages[i] !== ELLIPSIS) continue;
        const prev = typeof pages[i - 1] === 'number' ? (pages[i - 1] as number) : 0;
        const next = typeof pages[i + 1] === 'number' ? (pages[i + 1] as number) : totalPages + 1;
        if (next - prev === 2) pages[i] = prev + 1;
    }
    return pages.map(value =>
        value === ELLIPSIS ? { type: 'ellipsis' } : { type: 'page', value }
    );
}
