import * as zag from '@zag-js/accordion';
import * as collapsible from '@zag-js/collapsible';
import { normalizeProps, type Attrs } from '@zag-js/vanilla';
import { Machine } from '../../core/machine';
import { spreadProps } from '../../core/spread-props';
import { defineComponent } from '../../core/zag-component';

// what the collapsible needs from the accordion. `disabled` only stops its `beforematch` handler, the
// accordion renders `data-disabled` and `dir` on the content itself
type ItemCollapsibleProps = Pick<collapsible.Props, 'open' | 'disabled' | 'hiddenUntilFound'>;
type ItemCollapsible = { machine: Machine<any>; props: ItemCollapsibleProps };

/**
 * An Accordion. Each item content runs a collapsible, as in Ark: it owns the visibility, measures
 * `--height` and keeps a closing item visible until its exit animation ends.
 */
export class Accordion extends defineComponent('accordion', zag) {
    #collapsibles = new Map<HTMLElement, ItemCollapsible>();

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement): Attrs | undefined {
        const props = super.getPartProps(part, args, el);
        if (part !== 'itemContent' || !props) return props;
        // the collapsible renders these
        const { hidden, 'data-state': state, ...rest } = props;
        return rest;
    }

    ssrPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        const props = this.getPartProps(part, args);
        if (part !== 'itemContent' || !props) return props;
        const item = args as unknown as zag.ItemProps;
        const machine = this.#createCollapsible(item.value, this.#collapsibleProps(item));
        return { ...props, ...this.#collapsibleContentProps(machine) };
    }

    render(): void {
        super.render();
        for (const el of this.parts('itemContent')) {
            const item = this.getPartArgs('itemContent', el) as unknown as zag.ItemProps | null;
            if (item?.value !== undefined) this.#syncCollapsible(el, item);
        }
        // an item removed from the page takes its collapsible with it
        this.#collapsibles.forEach(({ machine }, el) => {
            if (el.isConnected) return;
            machine.stop();
            this.#collapsibles.delete(el);
        });
    }

    #collapsibleProps(item: zag.ItemProps): ItemCollapsibleProps {
        const state = this.api.getItemState(item);
        // read live, so updateProps() on the accordion reaches the collapsibles too
        return {
            open: state.expanded,
            disabled: state.disabled,
            hiddenUntilFound: this.machine.prop('hiddenUntilFound'),
        };
    }

    // the id is the same on the server and the client, so is the part attribute it renders
    #createCollapsible(value: string, props: ItemCollapsibleProps) {
        return new Machine(collapsible.machine, {
            id: `${this.id}:collapsible:${value}`,
            ...props,
        });
    }

    #collapsibleContentProps(machine: Machine<any>): Attrs {
        // the accordion owns the rest of the content's props
        const {
            id,
            dir,
            'data-disabled': disabled,
            ...props
        } = collapsible.connect(machine.service, normalizeProps).getContentProps();
        return props;
    }

    #syncCollapsible(el: HTMLElement, item: zag.ItemProps) {
        const props = this.#collapsibleProps(item);
        const existing = this.#collapsibles.get(el);
        if (existing) {
            // updateProps() always notifies, so only call it on a change
            const keys = Object.keys(props) as (keyof ItemCollapsibleProps)[];
            if (keys.every(key => existing.props[key] === props[key])) return;
            existing.props = props;
            existing.machine.updateProps(props);
            return;
        }

        const machine = this.#createCollapsible(item.value, props);
        const renderContent = () =>
            spreadProps(el, this.#collapsibleContentProps(machine), machine.scope.id);
        this.#collapsibles.set(el, { machine, props });
        renderContent();
        machine.subscribe(renderContent);
        machine.start();
        // Zag measures only when the state changes, so content open on load would close from a
        // `--height` of 0
        if (props.open) machine.send({ type: 'size.measure' });
    }

    destroy(): void {
        this.#collapsibles.forEach(({ machine }) => machine.stop());
        this.#collapsibles.clear();
        super.destroy();
    }
}
