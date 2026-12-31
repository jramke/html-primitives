import type { AnatomyPartName } from '@zag-js/anatomy';
import { Machine } from '../../core/machine';
import { ZagComponent, type PartDefaults } from '../../core/zag-component';
import { anatomy } from './form.anatomy';
import { connect } from './form.connect';
import { machine } from './form.machine';
import { splitProps } from './form.props';
import { getFieldMachinesFor, registerFormMachine, type FieldMachine } from './form.registry';
import type { FormApi, FormProps, FormState } from './form.types';

export type {
    FormApi,
    FormErrors,
    FormProps,
    FormSubmitResult,
    FormValidation,
    FormValueLeaf,
    FormValues,
    FormValuesObject,
    FormValueTree,
} from './form.types';

/**
 * A `<form>` that validates its Fields together, submits its values to your `onSubmit` and shows
 * what came of it: a state, an indicator per state, an error and a success text.
 */
export class Form extends ZagComponent<FormProps, FormApi, AnatomyPartName<typeof anatomy>> {
    static componentName = 'form';
    static zag = { anatomy, machine, connect, splitProps };

    #fieldSubscriptions = new Map<FieldMachine, () => void>();

    initMachine(props: FormProps & { id: string }): Machine<any> {
        const [machineProps] = splitProps(props);
        const created = new Machine(machine, machineProps);
        // in the browser: its fields find it there
        if (typeof document !== 'undefined') {
            registerFormMachine(this.optionalPart<HTMLFormElement>('root'), created);
        }
        return created;
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
        if (part === 'indicator') return this.api.getIndicatorProps(args.value as FormState);
        return super.getPartProps(part, args, el);
    }

    render(): void {
        const formEl = this.optionalPart<HTMLFormElement>('root');
        if (formEl) this.#subscribeToFields(formEl);
        super.render();
        this.api._userRenderFn?.(this);
    }

    renderPart(
        part: string,
        args: Record<string, unknown>,
        el: HTMLElement,
        defaults?: PartDefaults
    ): void {
        const text =
            part === 'errorText'
                ? statusText(el, this.api.getErrorText())
                : part === 'successText'
                  ? statusText(el, this.api.getSuccessText())
                  : defaults?.text;
        super.renderPart(part, args, el, { ...defaults, text });
    }

    destroy(): void {
        for (const unsubscribe of this.#fieldSubscriptions.values()) unsubscribe();
        this.#fieldSubscriptions.clear();
        super.destroy();
    }

    #subscribeToFields(formEl: HTMLFormElement) {
        for (const fieldMachine of getFieldMachinesFor(formEl).values()) {
            if (this.#fieldSubscriptions.has(fieldMachine)) continue;
            const unsubscribe = fieldMachine.subscribe(() => {
                this.machine.send({ type: 'FIELDS_CHANGED' });
                this.refresh();
            });
            this.#fieldSubscriptions.set(fieldMachine, unsubscribe);
        }
    }
}

// the text the server rendered stays the default, a status text replaces it while there is one
const defaults = new WeakMap<HTMLElement, string>();
function statusText(el: HTMLElement, text: string | null): string {
    if (!defaults.has(el)) defaults.set(el, el.textContent ?? '');
    return text ?? defaults.get(el)!;
}
