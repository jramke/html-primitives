import * as zag from '@zag-js/toast';
import { normalizeProps, type Attrs } from '@zag-js/vanilla';
import { Component } from '../../core/component';
import { Machine } from '../../core/machine';
import type { PartsOf } from '../../core/zag-component';

// only on a change: the machine measures a toast again on every mutation of its content
function setText(el: HTMLElement, text: string) {
    if (el.textContent !== text || el.children.length > 0) el.textContent = text;
}

function setChildren(el: HTMLElement, nodes: Node[]) {
    const same =
        el.childNodes.length === nodes.length &&
        nodes.every((node, i) => el.childNodes[i] === node);
    if (!same) el.replaceChildren(...nodes);
}

function hasContent(nodes: Node[]) {
    return nodes.some(node => node.nodeType === Node.ELEMENT_NODE || node.textContent?.trim());
}

/**
 * One toast. A `Toaster` creates it for every toast of its store, from a clone of its toast
 * template whose parts carry the id of the toast. The title, description and action show the
 * toast's text, or what the template put into them while it has none.
 *
 * A type change can swap every part except the root for the ones of another template (see
 * `replaceContent()`), so a subclass queries its parts in `render()` and keeps none.
 */
export class Toast extends Component<zag.Props, zag.Api, PartsOf<typeof zag> | 'indicator'> {
    static componentName = 'toast';

    #ghosts?: [HTMLElement, HTMLElement];
    // what the template put into a part, shown while the toast has no value for it
    #templateContent = new WeakMap<HTMLElement, Node[]>();

    initMachine(props: zag.Props): Machine<any> {
        return new Machine(zag.machine, props);
    }

    initApi(): zag.Api {
        return zag.connect(this.machine.service, normalizeProps);
    }

    render(): void {
        const root = this.optionalPart('root');
        if (!root) return;

        // the machine follows the height of the toast by observing its content
        const content = this.optionalPart('content');
        if (content) this.spreadProps(content, this.api.getContentProps());

        const title = this.optionalPart('title');
        const hasTitle = !!title && this.#fill(title, this.api.getTitleProps(), this.api.title);
        const description = this.optionalPart('description');
        const hasDescription =
            !!description &&
            this.#fill(description, this.api.getDescriptionProps(), this.api.description);

        // Zag links the title and the description only when they come from the toast
        this.spreadProps(root, {
            ...this.api.getRootProps(),
            'aria-labelledby': hasTitle ? title?.id : undefined,
            'aria-describedby': hasDescription ? description?.id : undefined,
        });

        if (!this.#ghosts) {
            const doc = root.ownerDocument;
            this.#ghosts = [doc.createElement('div'), doc.createElement('div')];
            root.prepend(this.#ghosts[0]);
            root.append(this.#ghosts[1]);
        }
        this.spreadProps(this.#ghosts[0], this.api.getGhostBeforeProps());
        this.spreadProps(this.#ghosts[1], this.api.getGhostAfterProps());

        // one indicator per type, by `data-type`: the one of the toast's type shows
        for (const indicator of this.parts('indicator')) {
            indicator.hidden = indicator.dataset.type !== this.api.type;
        }

        const action = this.optionalPart('actionTrigger');
        if (action) {
            const { label } = this.machine.prop('action') ?? {};
            this.#fill(action, this.api.getActionTriggerProps(), label);
            action.hidden = !this.machine.prop('action');
        }

        const close = this.optionalPart('closeTrigger');
        if (close) {
            this.spreadProps(close, this.api.getCloseTriggerProps());
            close.hidden = !this.api.closable;
        }
    }

    // Shows the text of the toast, or what the template put into the part while the toast has
    // none, hides the part when both are empty, and returns whether it shows something.
    #fill(el: HTMLElement, props: Attrs, value: unknown): boolean {
        this.spreadProps(el, props);
        if (!this.#templateContent.has(el)) this.#templateContent.set(el, [...el.childNodes]);
        const text = value == null ? '' : String(value);
        const fallback = this.#templateContent.get(el)!;
        if (text) setText(el, text);
        else setChildren(el, fallback);
        el.hidden = !text && !hasContent(fallback);
        return !el.hidden;
    }

    /**
     * Swaps the content of the toast for the one of another toast template, for a toast whose type
     * changes to a type with a template of its own. The toast keeps its root and its state, and
     * takes the attributes and children of `templateRoot`, whose parts carry the id of this toast.
     * Focus inside the toast moves to the same part of the new content, or to the root.
     *
     * @param templateRoot - The root of a clone of the other template.
     */
    replaceContent(templateRoot: HTMLElement): void {
        const root = this.optionalPart('root');
        if (!root) return;

        const active = root.ownerDocument.activeElement;
        const hadFocus = active !== root && root.contains(active);
        const focusedPart = hadFocus
            ? (['actionTrigger', 'closeTrigger'] as const).find(part =>
                  this.optionalPart(part)?.contains(active)
              )
            : undefined;

        // removes what the machine set and forgets it, so render() sets all of it again
        this.spreadProps(root, {});
        for (const name of root.getAttributeNames()) root.removeAttribute(name);
        for (const { name, value } of templateRoot.attributes) root.setAttribute(name, value);
        const children = [...templateRoot.childNodes];
        if (this.#ghosts) root.replaceChildren(this.#ghosts[0], ...children, this.#ghosts[1]);
        else root.replaceChildren(...children);

        this.render();

        if (hadFocus) {
            const target = focusedPart && this.optionalPart(focusedPart);
            (target && !target.hidden ? target : root).focus();
        }
    }
}
