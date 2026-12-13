// The pages of a Pagination as list entries, shared by the component and its paint function. No Zag
// import: getPages() mirrors Zag's getTransformedRange() for the paint step.

import type { Entry } from '../../core/repeat';

/** A page Zag shows, or an ellipsis between pages. */
export type Page = { type: 'page'; value: number } | { type: 'ellipsis' };

/** @internal The entries of the pages: an `item` per page, by its number, an `ellipsis` by its position. */
export function pageEntries(pages: Page[]): Entry[] {
    return pages.map((page, index) =>
        page.type === 'page'
            ? {
                  part: 'item',
                  value: String(page.value),
                  args: { ...page },
                  text: String(page.value),
              }
            : { part: 'ellipsis', index, args: { index } }
    );
}

const range = (start: number, end: number) =>
    Array.from({ length: end - start + 1 }, (_, index) => index + start);

/** @internal Zag's getTransformedRange(): the pages it shows around `page`. */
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
