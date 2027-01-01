import { createFilter } from '@zag-js/i18n-utils';
import * as zag from '@zag-js/menu';
import type { Attrs } from '@zag-js/vanilla';
import type { BaseProps } from '../../core/component';
import { ZagComponent, type PartsOf } from '../../core/zag-component';

/** The props of a Menu: Zag's, and what composes and fills it in the browser. */
export interface MenuProps extends Partial<zag.Props>, BaseProps {
    /** The id of the menu this one is a submenu of. Its trigger item carries this menu's id. */
    parentId?: string;
    /** The locale the filter of the input compares the items in. The one of the globals by default, else the `lang` of the page. */
    locale?: string;
    /** Called when a checkbox or radio item changes. The menu keeps the state, Zag does not. */
    onCheckedChange?: (details: { value: string; checked: boolean }) => void;
}

// the parts of an option item: the item, its text and its indicator need its `checked`
const OPTION_PARTS = new Set(['item', 'optionItem', 'itemText', 'itemIndicator']);
const OPTION_KEYS = ['type', 'name'];

// `name` is not Zag's: the radio items of one name are a group, of which one is checked
type OptionArgs = zag.OptionItemProps & { name?: string };

/**
 * A Menu. Its checkbox and radio items keep their state here: Zag only reports a click. A submenu
 * is a second Menu with `parentId`, and an input filters the items by their text while you type.
 */
export class Menu extends ZagComponent<MenuProps, zag.Api, PartsOf<typeof zag>> {
    static componentName = 'menu';
    static zag = zag;
    // `type` and `name` tell the option items apart, an item passes them to its text and indicator
    static keys = Object.fromEntries([...OPTION_PARTS].map(part => [part, OPTION_KEYS]));

    #checked = new Map<string, boolean>();
    // Submenus that linked themselves to this menu. Zag composes a trigger item from this menu's
    // item props and the child's trigger props, and marks it with the child's id.
    #submenus = new Set<Menu>();
    // the items the filter took out of the page, with the comment that marks where each belongs
    #filteredOut = new Map<HTMLElement, Comment>();

    transformProps(props: MenuProps): MenuProps {
        return {
            ...props,
            onOpenChange: details => {
                if (!details.open) this.#resetFilter();
                props.onOpenChange?.(details);
            },
        };
    }

    init(): this {
        super.init();
        this.#linkToParent();
        const input = this.optionalPart<HTMLInputElement>('input');
        if (input) {
            input.addEventListener('input', this.#filterOnInput);
            // shows the empty part of a menu without items before the first keystroke
            this.filterItems(input.value);
        }
        return this;
    }

    /** Whether a checkbox or radio item is checked. */
    isChecked(value: string): boolean {
        return this.#checked.get(value) ?? Boolean(this.items[value]?.checked);
    }

    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        // the parent renders the trigger item of a submenu, which carries its item marker too
        if (part === 'triggerItem') return null;
        if (part === 'item' && el.hasAttribute('data-menu-trigger-item')) return null;
        return super.getPartArgs(part, el);
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement): Attrs | undefined {
        // rendered by the parent menu, which passes the api of the submenu, see #renderTriggerItems()
        if (part === 'triggerItem') {
            const submenu = args.submenu as zag.Api | undefined;
            return submenu && this.api.getTriggerItemProps(submenu);
        }
        if (part === 'itemGroup' || part === 'itemGroupLabel') {
            const arg = part === 'itemGroup' ? 'id' : 'htmlFor';
            const key = (args[arg] ?? args.value) as string | undefined;
            const props = super.getPartProps(part, { [arg]: key }, el);
            return key === undefined ? props : { ...props, 'data-value': key };
        }
        if (!OPTION_PARTS.has(part) || !args.type) return super.getPartProps(part, args, el);

        const value = String(args.value);
        const option = {
            ...args,
            value,
            checked: this.#checked.get(value) ?? Boolean(args.checked),
        } as OptionArgs;
        if (part === 'itemText') return this.api.getItemTextProps(option);
        if (part === 'itemIndicator') return this.api.getItemIndicatorProps(option);
        return this.api.getOptionItemProps({
            ...option,
            onCheckedChange: checked => this.#setChecked(option, checked),
        });
    }

    #setChecked({ type, value, name }: OptionArgs, checked: boolean) {
        if (type === 'radio') {
            // a radio item unchecks the others of its name
            for (const el of this.parts('item')) {
                const args = this.getPartArgs('item', el);
                if (args?.type === 'radio' && args.name === name) {
                    this.#checked.set(String(args.value), false);
                }
            }
            checked = true;
        }
        this.#checked.set(value, checked);
        this.userProps.onCheckedChange?.({ value, checked });
        this.refresh();
    }

    render(): void {
        super.render();
        this.#renderTriggerItems();
    }

    // Spreads `getTriggerItemProps(childApi)` onto the trigger item of each linked submenu, which
    // carries the submenu's own id: the child finds it, not this menu.
    #renderTriggerItems() {
        this.#submenus.forEach(child => {
            // Before the child's setParent() resolved, Zag computes the props of a trigger, not of
            // a trigger item, and would mark the element with the child's trigger attribute.
            if (!child.machine.context.get('isSubmenu')) return;
            const el = child.optionalPart('triggerItem');
            if (!el) return;
            this.renderPart('triggerItem', { submenu: child.api }, el);
        });
    }

    // Zag's setParent()/setChild() take running services, which exist once both menus mounted:
    // a task later, so the order the two mount in does not matter.
    #linkToParent() {
        const { parentId } = this.userProps;
        if (!parentId) return;
        setTimeout(() => {
            const parent = this.getPeerInstance<Menu>(parentId);
            if (!parent) return;
            parent.#submenus.add(this);
            parent.api.setChild(this.machine.service);
            this.api.setParent(parent.machine.service);
            parent.refresh();
            this.machine.subscribe(() => parent.refresh());
        });
    }

    #filterOnInput = (event: Event) => {
        this.filterItems((event.target as HTMLInputElement).value);
    };

    /**
     * Shows the items whose text contains the query, ignoring case and accents, and takes the
     * others out of the page: Zag's keyboard navigation reads the items from there. Groups without
     * items follow, separators hide while there is a query, and the content, list and empty parts
     * get `data-empty` when no item is left.
     *
     * @param query - The text to look for in the `valueText` of each item, else its text.
     */
    filterItems(query: string): void {
        const text = query.trim();
        const doc = this.markers.doc;
        const locale = this.userProps.locale ?? (doc.documentElement.lang || undefined);
        const filter = createFilter({ sensitivity: 'base', locale });
        let visible = 0;

        for (const el of [...this.parts('item'), ...this.#filteredOut.keys()]) {
            const matches =
                !text || filter.contains(el.dataset.valuetext ?? el.textContent ?? '', text);
            const marker = this.#filteredOut.get(el);
            if (matches) {
                visible++;
                if (marker) {
                    marker.replaceWith(el);
                    this.#filteredOut.delete(el);
                }
            } else if (!marker) {
                const placeholder = doc.createComment('');
                el.replaceWith(placeholder);
                this.#filteredOut.set(el, placeholder);
            }
        }

        for (const group of this.parts('itemGroup')) {
            group.hidden = this.parts('item', group).length === 0;
        }
        for (const separator of this.parts('separator')) {
            separator.hidden = text !== '';
        }
        for (const part of ['content', 'list', 'empty'] as const) {
            this.optionalPart(part)?.toggleAttribute('data-empty', visible === 0);
        }
        this.refresh();
    }

    #resetFilter() {
        const input = this.optionalPart<HTMLInputElement>('input');
        if (!input) return;
        input.value = '';
        this.filterItems('');
    }

    destroy(): void {
        const { parentId } = this.userProps;
        const parent = parentId ? this.getPeerInstance<Menu>(parentId) : undefined;
        if (parent) parent.#submenus.delete(this);
        // a later mount on the same markup finds it unfiltered
        this.#resetFilter();
        this.optionalPart('input')?.removeEventListener('input', this.#filterOnInput);
        super.destroy();
    }
}
