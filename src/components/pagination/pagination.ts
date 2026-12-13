import * as zag from '@zag-js/pagination';
import type { Attrs } from '@zag-js/vanilla';
import type { BaseProps } from '../../core/component';
import { Template } from '../../core/template';
import { ZagComponent } from '../../core/zag-component';
import { placePages } from './pagination.pages';

/** The props of a Pagination: Zag's, and the URLs of its pages as data. */
export type PaginationProps = Partial<zag.Props> &
    BaseProps & {
        /**
         * The URL of every page, by page number: the `getPageUrl` of the links, as data, so the
         * server writes the same `href`s the browser does.
         */
        pageUrls?: Record<number, string>;
    };

/**
 * A Pagination. Without templates, the pages the server rendered are all there are. With an
 * `itemTemplate` (and an `ellipsisTemplate`) in the list, the list follows the pages Zag shows:
 * an item keeps its element while its page is shown, so a clicked item keeps the focus.
 */
export class Pagination extends ZagComponent<PaginationProps, zag.Api> {
    static componentName = 'pagination';
    static zag = zag;

    transformProps({ pageUrls, ...props }: PaginationProps): PaginationProps {
        if (props.getPageUrl || !pageUrls) return props;
        return { ...props, getPageUrl: ({ page }) => pageUrls[page] };
    }

    getPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        // a page is a number, `data-value` a string
        if (part === 'item')
            return super.getPartProps(part, { ...args, type: 'page', value: Number(args.value) });
        return super.getPartProps(part, args);
    }

    render(): void {
        const template = this.hydrator.query<HTMLTemplateElement>('itemTemplate');
        if (template?.parentElement) this.#renderPages(template, template.parentElement);
        super.render();
    }

    // one element per page Zag shows, in the list where the templates are
    #renderPages(itemTemplate: HTMLTemplateElement, list: Element) {
        const ellipsisTemplate = this.hydrator.query<HTMLTemplateElement>('ellipsisTemplate');
        placePages(
            list,
            this.api.pages,
            {
                items: this.hydrator.queryAll('item', list),
                ellipses: this.hydrator.queryAll('ellipsis', list),
            },
            (part, page) =>
                part === 'item'
                    ? this.#clone(itemTemplate, 'item', page)
                    : ellipsisTemplate
                      ? this.#clone(ellipsisTemplate, 'ellipsis')
                      : undefined,
            { item: itemTemplate, ellipsis: ellipsisTemplate }
        );
    }

    #clone(template: HTMLTemplateElement, part: string, page?: number) {
        const clone = new Template(template, page === undefined ? {} : { value: String(page) });
        const el = this.hydrator.query(part, clone);
        if (!el)
            throw new Error(
                `[vanilla-primitives] Pagination: the ${part} template has no ${part} in it.`
            );
        if (page !== undefined && !el.children.length && !el.textContent?.trim()) {
            el.textContent = String(page);
        }
        return { el, unit: clone.root };
    }
}
