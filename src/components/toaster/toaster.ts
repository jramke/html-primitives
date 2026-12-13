import * as zag from '@zag-js/toast';
import { normalizeProps } from '@zag-js/vanilla';
import { Component } from '../../core/component';
import { Machine } from '../../core/machine';
import { templateFor } from '../../core/repeat';
import { Template } from '../../core/template';
import { Toast } from '../toast/toast';

/** The props of a Toaster: those of Zag's toast store, and the labels of its parts. */
export type ToasterProps = zag.StoreProps & {
    id: string;
    translations?: { groupLabel?: string; closeTriggerLabel?: string };
};

interface MountedToast {
    toast: Toast;
    props: Partial<zag.Props>;
    el: HTMLElement;
    template: HTMLTemplateElement;
}

/**
 * Shows the toasts of a store: `store.create({ title, type })`. Every toast is a clone of a
 * `<template>` of the `toast` part in the toaster, `template('toast')` on the server: the one
 * whose condition fits the toast, `template('toast', { type: 'error' })`, else the one without.
 * The root of a template is a toast root, marked with any id: the clone carries the id of the
 * toast instead.
 */
export class Toaster extends Component<ToasterProps, zag.GroupApi> {
    static componentName = 'toaster';

    /** Creates, updates and dismisses the toasts of this toaster. */
    store!: zag.Store<string>;
    #toasts = new Map<string, MountedToast>();
    #toastTranslations?: zag.IntlTranslations;

    initMachine(props: ToasterProps): Machine<any> {
        const { id, translations, ...storeProps } = props;
        // on mount, not with the first toast, which may come long after or on a rare path
        if (!this.#templateFor(undefined)) {
            throw new Error(
                `[vanilla-primitives] Toaster "${id}" needs a template('toast') without a condition, for the toasts without a template of their own.`
            );
        }
        this.store = zag.createStore(storeProps);
        this.#toastTranslations = { closeTriggerLabel: translations?.closeTriggerLabel };
        return new Machine(zag.group.machine, { id, store: this.store });
    }

    initApi(): zag.GroupApi {
        return zag.group.connect(this.machine.service, normalizeProps);
    }

    render(): void {
        const root = this.hydrator.query('root');
        if (!root) return;
        this.spreadProps(
            root,
            this.api.getGroupProps({ label: this.userProps.translations?.groupLabel })
        );

        const ids = new Set<string>();
        const storeToasts = this.api.getToasts();
        // oldest first: the store lists the newest first, and #mount() prepends
        storeToasts.toReversed().forEach((storeProps, reversedIndex) => {
            const index = storeToasts.length - 1 - reversedIndex;
            const id = storeProps.id as string;
            ids.add(id);
            const props = { ...storeProps, index, translations: this.#toastTranslations };

            const mounted = this.#toasts.get(id);
            if (!mounted) {
                this.#toasts.set(id, this.#mount(root, id, props));
                return;
            }
            // only what changed: every updateProps() call stays in the machine for its whole life
            const changed = Object.fromEntries(
                Object.entries(props).filter(
                    ([key, value]) => mounted.props[key as keyof zag.Props] !== value
                )
            );
            mounted.props = props;
            if (Object.keys(changed).length > 0) mounted.toast.updateProps(changed);
            else mounted.toast.refresh();

            // after the props, so the new content renders and takes the focus with them
            const template = this.#templateFor(props.type)!;
            if (template !== mounted.template) {
                mounted.template = template;
                mounted.toast.replaceContent(this.#clone(template, id));
            }
        });

        this.#toasts.forEach((mounted, id) => {
            if (ids.has(id)) return;
            mounted.toast.destroy();
            mounted.el.remove();
            this.#toasts.delete(id);
        });
    }

    /**
     * Creates the `Toast` of one toast, once its element is in the page. Override it to use a
     * `Toast` of your own.
     */
    protected createToast(props: zag.Props & { id: string }): Toast {
        return new Toast(props).init();
    }

    #mount(root: HTMLElement, id: string, props: Partial<zag.Props>): MountedToast {
        const template = this.#templateFor(props.type)!;
        const el = this.#clone(template, id);
        // the newest toast comes first, as in the store
        root.prepend(el);
        const toast = this.createToast({
            ...props,
            id,
            parent: this.machine.service,
        } as zag.Props & {
            id: string;
        });
        return { toast, props, el, template };
    }

    #templateFor(type: string | undefined): HTMLTemplateElement | undefined {
        const templates = this.hydrator.queryAll<HTMLTemplateElement>('template');
        return templateFor(templates, { part: 'toast', args: { type } });
    }

    #clone(template: HTMLTemplateElement, id: string): HTMLElement {
        const { root } = new Template(template);
        const stencilId = root.getAttribute('data-toast-root');
        if (!stencilId) {
            throw new Error(
                '[vanilla-primitives] Toaster: the root of a toast template has to be a toast root.'
            );
        }
        // the parts of the clone carry the id of the template, the toast finds them by its own
        for (const el of [root, ...root.querySelectorAll('*')]) {
            for (const attribute of el.attributes) {
                if (attribute.name.startsWith('data-toast-') && attribute.value === stencilId) {
                    attribute.value = id;
                }
            }
        }
        return root;
    }

    destroy(): void {
        this.#toasts.forEach(({ toast, el }) => {
            toast.destroy();
            el.remove();
        });
        this.#toasts.clear();
        super.destroy();
    }
}
