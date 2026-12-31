import * as zag from '@zag-js/pagination';
import type { Attrs } from '@zag-js/vanilla';
import type { BaseProps } from '../../core/component';
import { translation, type WithTexts } from '../../core/translations';
import { ZagComponent, type PartsOf } from '../../core/zag-component';
import type { Entry } from '../../core/repeat';

const translations = {
    itemLabel: translation(
        ({ page, totalPages }: zag.ItemLabelDetails) => ({ page, totalPages }),
        ({ page, totalPages }) => (totalPages > 1 && page === totalPages ? 'last' : 'other')
    ),
};

/** The props of a Pagination: Zag's, and the URLs of its pages as data. */
export type PaginationProps = WithTexts<Partial<zag.Props>, typeof translations> &
    BaseProps & {
        /**
         * The URL of every page, by page number: the `getPageUrl` of the links, as data, so the
         * server writes the same `href`s the browser does.
         */
        pageUrls?: Record<number, string>;
    };

// an `item` per page, by its number, an `ellipsis` by its position
const pageEntries = (pages: zag.Api['pages']): Entry[] =>
    pages.map((page, index) =>
        page.type === 'page'
            ? {
                  part: 'item',
                  value: String(page.value),
                  args: { ...page },
                  text: String(page.value),
              }
            : { part: 'ellipsis', index, args: { index } }
    );

/**
 * A Pagination. The pages are a list, see `repeat()`: the server renders the pages it knows, or
 * none, and `<template>`s of the `item` and the `ellipsis` part in the list, and every render keeps
 * the list to the pages Zag shows. An item keeps its element while its page is shown, so a clicked
 * item keeps the focus.
 */
export class Pagination extends ZagComponent<PaginationProps, zag.Api, PartsOf<typeof zag>> {
    static componentName = 'pagination';
    static zag = zag;
    static translations = translations;
    static lists = { pages: (api: zag.Api) => pageEntries(api.pages) };

    transformProps({ pageUrls, ...given }: PaginationProps): PaginationProps {
        const props = super.transformProps(given);
        if (props.getPageUrl || !pageUrls) return props;
        return { ...props, getPageUrl: ({ page }) => pageUrls[page] };
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement): Attrs | undefined {
        // a page is a number, `data-value` a string
        if (part === 'item')
            return super.getPartProps(
                part,
                { ...args, type: 'page', value: Number(args.value) },
                el
            );
        return super.getPartProps(part, args, el);
    }
}
