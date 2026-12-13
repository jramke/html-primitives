import { set, type Paint } from '../../paint/runtime';
import { getPages, placePages } from './pagination.pages';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// With an itemTemplate it builds the list of pages as the component does, and the component keeps
// those elements.
export const paint: Paint = {
    attributes: [
        'data-selected',
        'aria-current',
        'data-disabled',
        'disabled',
        'href',
        'role',
        'aria-disabled',
    ],
    paint({ props, all }) {
        const pageSize: number = props.pageSize ?? props.defaultPageSize ?? 10;
        const totalPages = Math.ceil((props.count ?? 1) / pageSize);
        const page: number = props.page ?? props.defaultPage ?? 1;
        const button = (props.type ?? 'button') === 'button';
        const urls: Record<number, string> | undefined = props.pageUrls;

        const itemTemplate = all('itemTemplate')[0] as HTMLTemplateElement | undefined;
        const list = itemTemplate?.parentElement;
        if (itemTemplate && list) {
            const ellipsisTemplate = all('ellipsisTemplate')[0] as HTMLTemplateElement | undefined;
            const inList = (part: string) => all(part).filter(el => list.contains(el));
            placePages(
                list,
                getPages(page, totalPages, props.siblingCount ?? 1, props.boundaryCount ?? 1),
                { items: inList('item'), ellipses: inList('ellipsis') },
                (part, value) => {
                    const template = part === 'item' ? itemTemplate : ellipsisTemplate;
                    const unit = template?.content.firstElementChild?.cloneNode(true) as Element;
                    const attr =
                        part === 'item' ? 'data-pagination-item' : 'data-pagination-ellipsis';
                    const el = unit?.matches(`[${attr}]`) ? unit : unit?.querySelector(`[${attr}]`);
                    // ponytail: a template the parser has not finished yet is left to the component
                    if (!el) return undefined;
                    if (value !== undefined) {
                        el.setAttribute('data-value', String(value));
                        if (!el.children.length && !el.textContent?.trim())
                            el.textContent = String(value);
                    }
                    return { el, unit };
                },
                { item: itemTemplate, ellipsis: ellipsisTemplate }
            );
        }

        for (const el of all('item')) {
            if (el.closest('template')) continue;
            const value = Number(el.getAttribute('data-value'));
            set(el, 'data-selected', value === page);
            set(el, 'aria-current', value === page ? 'page' : false);
            if (!button && urls?.[value]) set(el, 'href', urls[value]);
        }
        // a link to the page it goes to, or a disabled link at the edge
        const edge = (parts: string[], disabled: boolean, target: number) => {
            for (const part of parts) {
                for (const el of all(part)) {
                    set(el, 'data-disabled', disabled);
                    if (button) set(el, 'disabled', disabled);
                    else if (disabled) {
                        set(el, 'role', 'link');
                        set(el, 'aria-disabled', 'true');
                    } else if (urls?.[target]) set(el, 'href', urls[target]);
                }
            }
        };
        edge(['previousTrigger'], page === 1, page - 1);
        edge(['firstTrigger'], page === 1, 1);
        edge(['nextTrigger'], page >= totalPages, page + 1);
        edge(['lastTrigger'], page >= totalPages, totalPages);
    },
};
