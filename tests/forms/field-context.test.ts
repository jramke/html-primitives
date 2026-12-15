import { afterEach, expect, it, vi } from 'vitest';
import { getInstance, mountAll } from '../../src';
import { paintPage, paints } from '../../src/paint';
import { Checkbox } from '../../src/components/checkbox/checkbox';
import { CheckboxGroup } from '../../src/components/checkbox-group/checkbox-group';
import { Combobox } from '../../src/components/combobox/combobox';
import { FileUpload } from '../../src/components/file-upload/file-upload';
import { Field, type FieldProps } from '../../src/components/field/field';
import { Form } from '../../src/components/form/form';
import { Input } from '../../src/components/input/input';
import { createCollector } from '../../src/ssr';
import { resetPage } from '../helpers';

afterEach(resetPage);

function page(html: string, entries: Array<[string, Record<string, unknown>]>) {
    const collector = createCollector();
    for (const [name, props] of entries) collector.add(name, { props: props as { id: string } });
    document.head.innerHTML = collector.toScript();
    document.body.innerHTML = html;
}

const tick = () => new Promise(resolve => setTimeout(resolve, 20));
const mountField = () =>
    mountAll('field', ({ props }) => new Field(props as FieldProps & { id: string }).init());
const mountCheckbox = () => mountAll('checkbox', ({ props }) => new Checkbox(props).init());

const fieldWithCheckbox = `
    <div data-field-root="f">
        <label data-field-label="f">Terms</label>
        <label data-checkbox-root="c"><div data-checkbox-control="c"></div>
        <input data-checkbox-hidden-input="c"></label>
        <span data-field-helper-text="f">Read them first.</span>
    </div>`;

it.each([
    ['the field first', [mountField, mountCheckbox]],
    ['the checkbox first', [mountCheckbox, mountField]],
])('a component in a Field takes its state and its description, with %s', async (_, mounts) => {
    page(fieldWithCheckbox, [
        ['field', { id: 'f', name: 'terms', required: true, disabled: true }],
        ['checkbox', { id: 'c' }],
    ]);
    mounts.forEach(mount => mount());
    // the field finds its texts in an effect
    await tick();

    const input = document.querySelector<HTMLInputElement>('[data-checkbox-hidden-input]')!;
    expect(input.name).toBe('terms');
    expect(input.disabled).toBe(true);
    expect(input.required).toBe(true);
    expect(input.getAttribute('aria-describedby')).toBe(
        document.querySelector('[data-field-helper-text]')!.id
    );
    // the label of the field points at the control of the checkbox
    expect(document.querySelector<HTMLLabelElement>('[data-field-label]')!.htmlFor).toBe(input.id);

    // what the field changes later reaches the checkbox, what the checkbox sets itself wins
    getInstance<Field>('field', 'f')!.api.setDisabled(false);
    await tick();
    expect(input.disabled).toBe(false);
    getInstance<Checkbox>('checkbox', 'c')!.updateProps({ name: 'own' });
    expect(input.name).toBe('own');

    // without the field the checkbox has its own props back
    getInstance<Field>('field', 'f')!.destroy();
    expect(input.required).toBe(false);
});

it('the checkboxes of a CheckboxGroup take their checked state from its value', async () => {
    page(
        `<div data-checkbox-group-root="g">
            ${['a', 'b']
                .map(
                    value => `<label data-checkbox-root="${value}"><div data-checkbox-control="${value}"></div>
                    <input data-checkbox-hidden-input="${value}"></label>`
                )
                .join('')}
        </div>`,
        [
            ['checkboxGroup', { id: 'g', name: 'toppings', defaultValue: ['b'] }],
            ['checkbox', { id: 'a', value: 'a' }],
            ['checkbox', { id: 'b', value: 'b' }],
        ]
    );
    mountAll('checkboxGroup', ({ props }) => new CheckboxGroup(props).init());
    mountCheckbox();

    const input = (value: string) =>
        document.querySelector<HTMLInputElement>(`[data-checkbox-hidden-input="${value}"]`)!;
    expect([input('a').checked, input('b').checked]).toEqual([false, true]);
    expect(input('a').name).toBe('toppings');

    input('a').click();
    await tick();
    expect(getInstance<CheckboxGroup>('checkboxGroup', 'g')!.api.value).toEqual(['b', 'a']);
    expect(input('a').checked).toBe(true);
});

it('a Form shows the messages a server returned for its fields and for itself', async () => {
    page(
        `<form data-form-root="form">
            <div data-field-root="email"><input data-field-control="email" name="email" value="a@b.c"></div>
            <p data-form-error-text="form">Something went wrong.</p>
        </form>`,
        [
            ['form', { id: 'form', objectName: 'user' }],
            ['field', { id: 'email', name: 'email' }],
        ]
    );
    // keyed by the path on the server, under the object the form edits
    let result: Record<string, string[]> = { 'user.email': ['Taken.'] };
    mountField();
    mountAll('form', ({ props }) =>
        new Form({ ...(props as { id: string }), onSubmit: () => result }).init()
    );
    const submit = async () => {
        document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        await tick();
    };

    await submit();
    expect(getInstance<Field>('field', 'email')!.api.errors).toEqual(['Taken.']);

    // a message stays with the value it was for
    const input = document.querySelector<HTMLInputElement>('[data-field-control]')!;
    input.value = 'd@e.f';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    // the field reads its value 100 ms after the last change
    await new Promise(resolve => setTimeout(resolve, 150));
    expect(getInstance<Field>('field', 'email')!.api.errors).toEqual([]);

    result = { user: ['The server is busy.'] };
    await submit();
    expect(document.querySelector('[data-form-error-text]')!.textContent).toBe(
        'The server is busy.'
    );
});

it('the paint step gives a component what its Field and its group give it once mounted', async () => {
    page(
        `<div data-field-root="f">
            <div data-checkbox-group-root="g">
                ${['a', 'b']
                    .map(
                        value => `<label data-checkbox-root="${value}"><div data-checkbox-control="${value}"></div>
                        <input data-checkbox-hidden-input="${value}"></label>`
                    )
                    .join('')}
            </div>
        </div>`,
        [
            ['field', { id: 'f', name: 'toppings', disabled: true }],
            ['checkboxGroup', { id: 'g', defaultValue: ['b'] }],
            ['checkbox', { id: 'a', value: 'a' }],
            ['checkbox', { id: 'b', value: 'b' }],
        ]
    );
    paintPage(paints);
    const inputs = () =>
        [...document.querySelectorAll<HTMLInputElement>('[data-checkbox-hidden-input]')].map(
            input => [input.checked, input.disabled, input.name]
        );
    const painted = inputs();
    expect(painted).toEqual([
        [false, true, 'toppings'],
        [true, true, 'toppings'],
    ]);

    mountField();
    mountAll('checkboxGroup', ({ props }) => new CheckboxGroup(props).init());
    mountCheckbox();
    await tick();
    expect(inputs()).toEqual(painted);
});

it('a component rendered on the server inside a group takes its state from it', () => {
    const collector = createCollector();
    const field = Field.ssr(collector, { name: 'toppings', disabled: true });
    const group = CheckboxGroup.ssr(collector, { defaultValue: ['b'] }, { inside: field });
    const input = (value: string) =>
        Checkbox.ssr(collector, { value }, { inside: group }).hiddenInput();
    expect(
        [input('a'), input('b')].map(({ name, checked, disabled }) => [name, checked, disabled])
    ).toEqual([
        ['toppings', undefined, 'disabled'],
        ['toppings', 'checked', 'disabled'],
    ]);
});

it("a control's own rule, a soft maxLength, makes the Field around it invalid", async () => {
    page(
        `<div data-field-root="f">
            <input data-input-input="i" value="toolong">
            <p data-field-error-text="f" data-match="tooLong"></p>
        </div>`,
        [
            ['field', { id: 'f', name: 'title', validationMode: 'onChange' }],
            ['input', { id: 'i', maxLength: 3, maxLengthBehavior: 'invalid' }],
        ]
    );
    mountAll('input', ({ props }) => new Input(props).init());
    mountField();
    await tick();
    const field = getInstance<Field>('field', 'f')!;
    field.api.validate();
    await tick();
    expect(field.api.invalid).toBe(true);
    expect(field.api.validity?.tooLong).toBe(true);
    expect(document.querySelector('input')!.hasAttribute('data-over-limit')).toBe(true);

    // without the input the rule goes with it
    getInstance<Input>('input', 'i')!.destroy();
    field.api.validate();
    await tick();
    expect(field.api.invalid).toBe(false);
});

it('a change Zag makes without an event reaches the Field: an item picked in a Combobox', async () => {
    page(
        `<div data-field-root="f"><div data-combobox-root="c"><input data-combobox-input="c"></div></div>`,
        [
            ['field', { id: 'f', name: 'city' }],
            ['combobox', { id: 'c', collection: { items: [{ value: 'ber', label: 'Berlin' }] } }],
        ]
    );
    mountField();
    mountAll('combobox', ({ props }) => new Combobox(props).init());
    const changes = vi.fn<(event: Event) => void>();
    document.querySelector('[data-field-root]')!.addEventListener('change', changes);

    getInstance<Combobox>('combobox', 'c')!.api.selectValue('ber');
    await tick();

    expect(changes).toHaveBeenCalledOnce();
    expect((changes.mock.calls[0][0].target as Element).matches('[data-combobox-input]')).toBe(
        true
    );
});

it('the parts of a FileUpload that take the focus are described by its Field', async () => {
    page(
        `<div data-field-root="f">
            <div data-file-upload-root="u">
                <div data-file-upload-dropzone="u"></div><button data-file-upload-trigger="u"></button>
                <input data-file-upload-hidden-input="u">
            </div>
            <p data-field-helper-text="f">PDF only.</p>
        </div>`,
        [
            ['field', { id: 'f', name: 'cv' }],
            ['fileUpload', { id: 'u' }],
        ]
    );
    mountField();
    mountAll('fileUpload', ({ props }) => new FileUpload(props).init());
    await tick();

    const helperId = document.querySelector('[data-field-helper-text]')!.id;
    for (const part of ['dropzone', 'trigger']) {
        const el = document.querySelector(`[data-file-upload-${part}]`)!;
        expect(el.getAttribute('aria-describedby')).toBe(helperId);
    }
});

it('a prop the server took from the Field follows the Field, not the hydration data', async () => {
    const collector = createCollector();
    collector.add('field', { props: { id: 'f', name: 'rows[1][ok]', disabled: true } });
    collector.add('checkbox', {
        props: { id: 'c', name: 'rows[1][ok]', disabled: true, required: true },
        inherited: ['name', 'disabled'],
    });
    document.head.innerHTML = collector.toScript();
    document.body.innerHTML = fieldWithCheckbox;
    const input = document.querySelector<HTMLInputElement>('[data-checkbox-hidden-input]')!;

    // without a mounted Field the props of the server hold
    mountCheckbox();
    expect([input.name, input.disabled]).toEqual(['rows[1][ok]', true]);

    mountField();
    const field = getInstance<Field>('field', 'f')!;
    field.updateProps({ name: 'rows[0][ok]', disabled: false, required: false });
    await tick();
    expect([input.name, input.disabled]).toEqual(['rows[0][ok]', false]);
    // the checkbox's own
    expect(input.required).toBe(true);
});
