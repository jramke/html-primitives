import * as zag from '@zag-js/pagination';
import type { Attrs } from '@zag-js/vanilla';
import type { BaseProps } from '../../core/component';
import { Template } from '../../core/template';
import { ZagComponent } from '../../core/zag-component';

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

    // Puts one element per page Zag shows into the list, where the templates are. The elements of
    // pages still shown stay, new ones come from the templates, the others leave.
    #renderPages(itemTemplate: HTMLTemplateElement, list: Element) {
        const ellipsisTemplate = this.hydrator.query<HTMLTemplateElement>('ellipsisTemplate');
        const inList = (part: string) =>
            this.hydrator.queryAll(part, list).map(el => ({ el, unit: unitOf(el, list) }));
        const items = new Map(inList('item').map(entry => [Number(entry.el.dataset.value), entry]));
        const ellipses = inList('ellipsis');

        const units: Element[] = [];
        this.api.pages.forEach((page, index) => {
            if (page.type === 'page') {
                const entry =
                    items.get(page.value) ?? this.#clone(itemTemplate, 'item', page.value);
                items.delete(page.value);
                if (entry) units.push(entry.unit);
                return;
            }
            // without an ellipsis template, the list leaves the ellipses out
            const entry =
                ellipses.shift() ?? (ellipsisTemplate && this.#clone(ellipsisTemplate, 'ellipsis'));
            if (!entry) return;
            entry.el.setAttribute('data-index', String(index));
            units.push(entry.unit);
        });
        [...items.values(), ...ellipses].forEach(({ unit }) => unit.remove());

        // in order, before the first template, moving only what is not in place already
        const anchor =
            ellipsisTemplate?.parentElement === list &&
            ellipsisTemplate.compareDocumentPosition(itemTemplate) &
                Node.DOCUMENT_POSITION_FOLLOWING
                ? ellipsisTemplate
                : itemTemplate;
        let cursor: Element | null =
            [...list.children].find(child => units.includes(child)) ?? anchor;
        for (const unit of units) {
            if (unit === cursor) cursor = cursor.nextElementSibling;
            else if (cursor) cursor.before(unit);
            else list.append(unit);
        }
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

// the direct child of the list that holds the part, the part itself without a wrapper
function unitOf(el: Element, list: Element): Element {
    let unit = el;
    while (unit.parentElement && unit.parentElement !== list) unit = unit.parentElement;
    return unit;
}
