// A machine of your own, in the shape of Zag's: an anatomy, a machine and a connect function.
// See https://zagjs.com/overview/custom-machine for what each piece does.
import { createAnatomy } from '@zag-js/anatomy';
import { createMachine, type EventObject, type Service } from '@zag-js/core';
import type { NormalizeProps, PropTypes } from '@zag-js/types';

export const anatomy = createAnatomy('counter', [
    'root',
    'label',
    'decrementTrigger',
    'value',
    'incrementTrigger',
]);
const parts = anatomy.build();

export interface CounterProps {
    id: string;
    /** The value to start with. */
    defaultValue?: number;
    /** The value, when you control it. */
    value?: number;
    min?: number;
    max?: number;
    step?: number;
    disabled?: boolean;
    onValueChange?: (details: { value: number }) => void;
}

interface CounterSchema {
    state: 'idle';
    props: CounterProps;
    context: { value: number };
    event: EventObject;
    action: string;
    guard: string;
    effect: string;
}

export const machine = createMachine<CounterSchema>({
    props: ({ props }) => ({ defaultValue: 0, min: 0, max: 10, step: 1, ...props }),
    context: ({ prop, bindable }) => ({
        value: bindable(() => ({
            defaultValue: prop('defaultValue')!,
            value: prop('value'),
            onChange: value => prop('onValueChange')?.({ value }),
        })),
    }),
    initialState: () => 'idle',
    on: {
        INCREMENT: { guard: 'canIncrement', actions: ['increment'] },
        DECREMENT: { guard: 'canDecrement', actions: ['decrement'] },
    },
    states: { idle: {} },
    implementations: {
        guards: {
            canIncrement: ({ context, prop }) => context.get('value') < prop('max')!,
            canDecrement: ({ context, prop }) => context.get('value') > prop('min')!,
        },
        actions: {
            increment: ({ context, prop }) =>
                context.set('value', Math.min(prop('max')!, context.get('value') + prop('step')!)),
            decrement: ({ context, prop }) =>
                context.set('value', Math.max(prop('min')!, context.get('value') - prop('step')!)),
        },
    },
});

export function connect<T extends PropTypes>(
    service: Service<CounterSchema>,
    normalize: NormalizeProps<T>
) {
    const { context, prop, send, scope } = service;
    const value = context.get('value');
    const disabled = !!prop('disabled');
    const atMin = value <= prop('min')!;
    const atMax = value >= prop('max')!;
    const trigger = (blocked: boolean, type: string, label: string) =>
        normalize.button({
            type: 'button',
            disabled: blocked,
            'aria-label': label,
            'aria-controls': `${scope.id}:value`,
            'data-disabled': blocked ? '' : undefined,
            onClick: () => send({ type }),
        });

    return {
        value,
        getRootProps: () =>
            normalize.element({
                ...parts.root.attrs(scope.id),
                'data-disabled': disabled ? '' : undefined,
            }),
        getLabelProps: () =>
            normalize.label({
                ...parts.label.attrs(scope.id),
                id: `${scope.id}:label`,
                htmlFor: `${scope.id}:value`,
            }),
        getValueProps: () =>
            normalize.element({
                ...parts.value.attrs(scope.id),
                id: `${scope.id}:value`,
                role: 'status',
                'aria-labelledby': `${scope.id}:label`,
            }),
        getDecrementTriggerProps: () => ({
            ...parts.decrementTrigger.attrs(scope.id),
            ...trigger(disabled || atMin, 'DECREMENT', 'Decrease'),
        }),
        getIncrementTriggerProps: () => ({
            ...parts.incrementTrigger.attrs(scope.id),
            ...trigger(disabled || atMax, 'INCREMENT', 'Increase'),
        }),
    };
}
