import type { AnatomyPartName } from '@zag-js/anatomy';
import { Machine } from '../../core/machine';
import { ZagComponent, type FieldContext } from '../../core/zag-component';
import { getFieldMessages } from '../form/form.fields';
import { trimArraySuffix } from '../form/form.path';
import {
    getFieldMachinesFor,
    getFormMachineFor,
    registerFieldMachineForForm,
    unregisterFieldMachineForForm,
} from '../form/form.registry';
import { readFormValues } from '../form/form.values';
import { anatomy } from './field.anatomy';
import { connect } from './field.connect';
import { FIELD_VALUE_CHANGE_EVENT } from './field.dom';
import {
    FIELD_DEPENDENCY_CHANGE_EVENT,
    connectField,
    createFieldHandleExtras,
    type FieldClientApi,
    type FieldDependencyChangeDetail,
} from './field.handle';
import { machine } from './field.machine';
import { isPointerPressed, whenPointerReleased } from './field.pointer';
import { splitProps } from './field.props';
import { registerFieldMachine, unregisterFieldMachine, type FieldMachine } from './field.registry';
import type { FieldConstraint, FieldProps, ValidateDetails, ValidateResult } from './field.types';
import { toErrorArray } from './field.utils';
import { getComparableFieldValue, getCurrentFieldValue, type FieldValue } from './field.value';

export type { FieldClientApi, FieldDependencyChangeDetail, FieldHandle } from './field.handle';
export type { FieldProps } from './field.types';
export type { FieldValue } from './field.value';

// parts whose visibility shifts the layout, see `render()`
const SHIFTING = new Set(['errorText', 'indicator']);

/**
 * A label, a control, a helper text and error texts, and the validation of the value. A component
 * inside it with a `control` part, a Select or a Checkbox, takes its `disabled`, `readOnly`,
 * `required`, `invalid` and `name` and is described by its texts, see `FieldContext`. A native
 * `<input>`, `<textarea>` or `<select>` is its `control` part.
 */
export class Field extends ZagComponent<
    FieldProps,
    FieldClientApi,
    AnatomyPartName<typeof anatomy>
> {
    static componentName = 'field';
    static zag = { anatomy, machine, connect, splitProps };
    static keys = { errorText: ['match'], indicator: ['type'] };
    static texts = {
        // the messages, in the error text without a `match`; a narrowed one keeps its own text
        errorText: ((api: FieldClientApi, args: Record<string, unknown>) =>
            args.match === undefined && api.errors.length > 0
                ? api.errors.join(' ')
                : undefined) as (api: unknown, args: Record<string, unknown>) => string,
    };

    #ownValidate: FieldProps['validate'];
    #cleanups: Array<() => void> = [];
    #cancelDeferredRender: (() => void) | undefined;
    #deferring = false;
    #control: ZagComponent | undefined;

    get fieldMachine(): FieldMachine {
        return this.machine as FieldMachine;
    }

    initMachine(props: FieldProps & { id: string }): Machine<any> {
        const [machineProps] = splitProps(props);
        this.#ownValidate = machineProps.validate;
        const created = new Machine(machine, {
            ...machineProps,
            validate: details => this.#validate(details),
        });
        // in the browser: its form and the components inside find it there
        if (typeof document !== 'undefined') {
            const rootEl = this.optionalPart('root');
            registerFieldMachine(rootEl, created);
            registerFieldMachineForForm(rootEl, created);
        }
        return created;
    }

    initApi(): FieldClientApi {
        return connectField(this.fieldMachine);
    }

    init(): this {
        super.init();
        this.#listenToDependencies();
        return this;
    }

    updateProps(newProps: Partial<FieldProps>): void {
        const { validate, ...rest } = newProps;
        if ('validate' in newProps) this.#ownValidate = validate;
        super.updateProps(rest);
    }

    render(): void {
        // Showing or hiding texts shifts the layout. Pressing a button blurs the field on mousedown,
        // so doing it now would move the button away from under the pointer and lose the click.
        this.#deferring = isPointerPressed();
        if (this.#deferring) {
            this.#cancelDeferredRender ??= whenPointerReleased(() => {
                this.#cancelDeferredRender = undefined;
                this.render();
            });
        }
        super.render();
    }

    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        if (this.#deferring && SHIFTING.has(part)) return null;
        return super.getPartArgs(part, el);
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
        // a native element is the control: Zag's props of each differ in `readOnly` only
        if (part === 'control' && el) {
            const native = { input: 'input', textarea: 'textarea', select: 'select' }[el.localName];
            if (native) return super.getPartProps(native, args, el);
        }
        const props = super.getPartProps(part, args, el);
        // the label points at the control of the component inside, once it mounted
        if (part === 'label' && props && this.#control) {
            const control = (this.#control.constructor as typeof ZagComponent).control!;
            const id = this.#control.optionalPart(control)?.id;
            if (id) return { ...props, for: id };
        }
        return props;
    }

    destroy(): void {
        const rootEl = this.fieldMachine.refs.get('rootEl');
        if (rootEl) unregisterFieldMachine(rootEl);
        unregisterFieldMachineForForm(rootEl, this.fieldMachine);
        this.#cancelDeferredRender?.();
        for (const cleanup of this.#cleanups.splice(0)) cleanup();
        super.destroy();
    }

    fieldContext(): FieldContext {
        const api = this.api;
        return {
            props: () => ({
                disabled: api.disabled,
                readOnly: api.readOnly,
                required: api.required,
                invalid: api.invalid,
                name: api.name,
            }),
            attrs: {
                'aria-describedby': api.ariaDescribedby,
                // the parts Zag leaves without one, such as the root of a RadioGroup
                'aria-invalid': api.invalid || undefined,
            },
            constrain: constraint =>
                createFieldHandleExtras(this.fieldMachine).setConstraint(
                    constraint as FieldConstraint | null
                ),
            mounted: component => {
                this.#control = component;
                // the field read its first value from the server's markup, the component may have
                // rendered another one, such as a Select its selected option
                this.fieldMachine.send({ type: 'BASELINE' });
                this.refresh();
            },
        };
    }

    // the form's messages for this field, then the ones of the `validate` you passed
    #validate(details: ValidateDetails): ValidateResult | Promise<ValidateResult> {
        const formMachine = getFormMachineFor(this.fieldMachine.refs.get('rootEl'));
        const formMessages = formMachine
            ? getFieldMessages(formMachine, this.fieldMachine.prop('name'))
            : [];
        const own = this.#ownValidate?.(details);
        if (isPromise(own)) return own.then(result => [...formMessages, ...toErrorArray(result)]);
        return [...formMessages, ...toErrorArray(own)];
    }

    // `listenTo`: when a named sibling field of the form changes its value, this field dispatches
    // `html-primitives:field:dependencychange` and validates as if its own value changed. A sibling may
    // register later than this field, so it subscribes again whenever a form registers.
    #listenToDependencies() {
        const listenTo = this.fieldMachine.prop('listenTo');
        const rootEl = this.fieldMachine.refs.get('rootEl');
        const formEl = rootEl?.closest('form');
        if (!listenTo?.length || !rootEl || !formEl) return;

        const names = listenTo.map(trimArraySuffix);
        const pending = new Set(names);
        const readSibling = (sibling: FieldMachine): FieldValue =>
            getCurrentFieldValue(
                sibling.refs.get('rootEl'),
                sibling.prop('name'),
                sibling.prop('defaultValue')
            );

        const announce = () => {
            const dependencies: Record<string, FieldValue> = {};
            listenTo.forEach((name, index) => {
                const sibling = getFieldMachinesFor(rootEl).get(names[index]);
                dependencies[name] = sibling ? readSibling(sibling) : null;
            });
            const detail: FieldDependencyChangeDetail = {
                name: this.fieldMachine.prop('name'),
                dependencies,
                values: readFormValues(formEl),
            };
            rootEl.dispatchEvent(
                new CustomEvent(FIELD_DEPENDENCY_CHANGE_EVENT, { bubbles: true, detail })
            );
            this.fieldMachine.send({
                type: 'CONTROL.CHANGE',
                value: getComparableFieldValue(
                    rootEl,
                    this.fieldMachine.prop('name'),
                    this.fieldMachine.prop('defaultValue')
                ),
            });
        };

        const trySubscribe = () => {
            for (const name of Array.from(pending)) {
                const siblingRootEl = getFieldMachinesFor(rootEl).get(name)?.refs.get('rootEl');
                if (!siblingRootEl) continue;
                siblingRootEl.addEventListener(FIELD_VALUE_CHANGE_EVENT, announce);
                this.#cleanups.push(() =>
                    siblingRootEl.removeEventListener(FIELD_VALUE_CHANGE_EVENT, announce)
                );
                pending.delete(name);
            }
            if (pending.size === 0) {
                formEl.removeEventListener('html-primitives:form:registered', trySubscribe);
            }
        };

        trySubscribe();
        if (pending.size > 0) {
            formEl.addEventListener('html-primitives:form:registered', trySubscribe);
            this.#cleanups.push(() =>
                formEl.removeEventListener('html-primitives:form:registered', trySubscribe)
            );
        }
    }
}

function isPromise(value: unknown): value is Promise<ValidateResult> {
    return typeof value === 'object' && value !== null && 'then' in value;
}
