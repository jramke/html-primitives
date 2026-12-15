import { repeatParts } from '../../core/repeat';
import { set, type Paint, type PaintChecks } from '../../paint/runtime';
import { getPages, pageEntries } from './pagination.pages';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Its pages are a list: built from the templates of the `item` and the `ellipsis` part, as the
// component builds them, which keeps those elements.
export const paint: Paint = {
    paint({ props, all, parts }) {
        const pageSize: number = props.pageSize ?? props.defaultPageSize ?? 10;
        const totalPages = Math.ceil((props.count ?? 1) / pageSize);
        const page: number = props.page ?? props.defaultPage ?? 1;
        const button = (props.type ?? 'button') === 'button';
        const urls: Record<number, string> | undefined = props.pageUrls;

        const list = all('template')[0]?.parentElement;
        if (list) {
            const pages = getPages(
                page,
                totalPages,
                props.siblingCount ?? 1,
                props.boundaryCount ?? 1
            );
            repeatParts(list, pageEntries(pages), { componentName: 'pagination', id: props.id });
        }

        for (const el of all('item')) {
            if (el.closest('template')) continue;
            const value = Number(el.getAttribute('data-value'));
            set(el, 'data-selected', value === page);
            set(el, 'aria-current', value === page ? 'page' : null);
            if (!button && urls?.[value]) set(el, 'href', urls[value]);
        }
        // a link to the page it goes to, or a disabled link at the edge
        const edge = (names: string[], disabled: boolean, target: number) => {
            for (const name of names) {
                for (const el of parts(name)) {
                    set(el, 'data-disabled', disabled);
                    if (button) set(el, 'disabled', disabled);
                    else if (disabled) {
                        set(el, 'role', 'link');
                        set(el, 'aria-disabled', true);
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

export const checks: PaintChecks = {
    attributes: [
        'data-selected',
        'aria-current',
        'data-disabled',
        'disabled',
        'href',
        'role',
        'aria-disabled',
    ],
};
