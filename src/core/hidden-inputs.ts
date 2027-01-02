import type { Markers } from './markers';

/** What `syncHiddenInputs()` needs of a component: a `ZagComponent` has it all. */
interface Submitter {
    markers: Markers;
    machine: { prop(name: string): any };
    api: { disabled: boolean };
}

/**
 * Makes the root hold one hidden input per value, for a component whose visible input shows something
 * else than what the form submits. Without a `name` there are none.
 */
export function syncHiddenInputs(component: Submitter, values: string[]): void {
    const { markers, machine, api } = component;
    const root = markers.optionalPart('root');
    if (!root) return;
    const name: string | undefined = machine.prop('name');
    const form: string | undefined = machine.prop('form');
    const submitted = name ? values : [];

    const inputs = markers.parts<HTMLInputElement>('hiddenInput', root);
    while (inputs.length > submitted.length) inputs.pop()!.remove();
    while (inputs.length < submitted.length) {
        const input = root.ownerDocument.createElement('input');
        input.type = 'hidden';
        markers.mark(input, 'hiddenInput');
        root.append(input);
        inputs.push(input);
    }
    inputs.forEach((input, index) => {
        input.name = name!;
        input.value = submitted[index];
        input.disabled = api.disabled;
        if (form) input.setAttribute('form', form);
        else input.removeAttribute('form');
    });
}
