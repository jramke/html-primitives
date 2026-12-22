// The states the types of the props do not lead to, by component, found by reading Zag's machine and
// connect function: the `contract` skill says how. Every rule of the contract has to hold in them too.
// `args` are the arguments of a getter, for a part that needs more than a value: { stage: 'default' }.

const steps = [{ value: 'a' }, { value: 'b' }];
const toc = [
    { value: 'a', depth: 2 },
    { value: 'b', depth: 3 },
];
const swatches = [{ value: '#ff0000' }, { value: '#00ff00' }, { value: '#00ff00', disabled: true }];
const channels = { channelInput: [{ channel: 'hex' }], channelSliderThumb: [{ channel: 'hue' }] };
const swatch = {
    swatch: swatches,
    swatchTrigger: swatches,
    swatchIndicator: swatches,
    ...channels,
};
const actions = {
    actionTrigger: ['start', 'pause', 'resume', 'reset', 'restart'].map(action => ({ action })),
};
const panel = {
    stageTrigger: ['default', 'minimized', 'maximized'].map(stage => ({ stage })),
    resizeTrigger: [{ placement: 's' }],
};
const handle = { resizeTrigger: [{ id: 'a:b' }, { id: 'a:b', disabled: true }] };
const indicator = {
    indicator: ['idle', 'loading', 'disabled'].map(value => ({ value })),
};
// `maxLengthBehavior: 'invalid'` makes a text that is too long invalid, unless `invalid` says so itself
const tooLong = { defaultValue: 'abc', maxLength: 2 };
const text = [
    { props: tooLong },
    { props: { ...tooLong, maxLengthBehavior: 'warn' } },
    { props: { ...tooLong, maxLengthBehavior: 'invalid' } },
    { props: { ...tooLong, maxLengthBehavior: 'invalid', invalid: false } },
    { props: { defaultValue: 'ab', maxLength: 2, maxLengthBehavior: 'invalid' } },
];
const field = {
    errorText: [{ match: true }, { match: 'valueMissing' }],
    indicator: ['required', 'invalid', 'valid', 'validating'].map(type => ({ type })),
};
const link = {
    link: [{ value: 'a' }, { value: 'a', current: true }, { value: 'a', current: false }],
};

/** @type {Record<string, import('../dist/contract.js').ContractState[]>} */
export const states = {
    // a loading button is disabled, and one that keeps its focus says so with `aria-disabled` alone
    button: [
        { props: {}, args: indicator },
        { props: { loading: true }, args: indicator },
        { props: { disabled: true }, args: indicator },
        { props: { loading: true, disabled: false } },
        { props: { focusableWhenDisabled: true } },
        { props: { disabled: true, focusableWhenDisabled: true } },
        { props: { loading: true, focusableWhenDisabled: true } },
    ],
    // a group that is full disables what is left to check
    checkboxGroup: [
        { props: { defaultValue: ['a'], maxSelectedValues: 1 } },
        { props: { defaultValue: ['a'], maxSelectedValues: 2 } },
    ],
    // a swatch is checked by its color, in any format
    colorPicker: [
        { props: {}, args: swatch },
        { props: { defaultValue: '#ff0000' }, args: swatch },
        { props: { value: 'rgb(255, 0, 0)' }, args: swatch },
        { props: { disabled: true }, args: swatch },
        { props: { readOnly: true }, args: swatch },
        { props: { invalid: true }, args: swatch },
    ],
    input: text,
    textarea: text,
    // the triggers stop at `min` and `max`, a view ends at `minView` and `maxView`
    datePicker: [
        { props: { min: '2026-12-01', defaultFocusedValue: '2026-12-10' } },
        { props: { max: '2026-12-31', defaultFocusedValue: '2026-12-10' } },
        { props: { min: '2020-01-01', max: '2030-12-31', defaultFocusedValue: '2026-12-10' } },
        { props: { min: '2026-12-01', max: '2026-12-31', defaultValue: ['2026-12-10'] } },
        { props: { selectionMode: 'range', defaultValue: ['2026-12-10', '2026-12-12'] } },
        { props: { selectionMode: 'multiple', defaultValue: ['2026-12-10', '2026-12-12'] } },
    ],
    field: [
        { props: {}, args: field },
        { props: { required: true }, args: field },
        { props: { invalid: true }, args: field },
        { props: { invalid: true, disabled: true }, args: field },
    ],
    floatingPanel: [
        { props: {}, args: panel },
        { props: { disabled: true }, args: panel },
        { props: { resizable: false }, args: panel },
        { props: { resizable: true }, args: panel },
        { props: { draggable: false }, args: panel },
    ],
    form: [{ props: {}, args: { indicator: [{ value: 'ready' }, { value: 'submitting' }] } }],
    // Zag's docs data has no types for it
    gridlist: [
        { props: { value: ['a'] } },
        { props: { value: ['a'], defaultValue: ['b'] } },
        { props: { selectionMode: 'none', defaultValue: ['a'] } },
        { props: { selectionMode: 'multiple', defaultValue: ['a', 'b'] } },
        { props: { defaultFocusedValue: 'a' } },
    ],
    listbox: [
        { props: { selectionMode: 'multiple', defaultValue: ['a', 'b'] } },
        { props: { selectionMode: 'extended', defaultValue: ['a'], disabled: true } },
    ],
    navigationMenu: [
        { props: {}, args: link },
        { props: { defaultValue: 'a' }, args: link },
    ],
    splitter: [
        { props: {}, args: handle },
        { props: { disabled: true }, args: handle },
        { props: { panels: [{ id: 'a', disabled: true }, { id: 'b' }] }, args: handle },
    ],
    // which step can be reached follows from the steps
    steps: [
        { props: { items: steps } },
        { props: { items: steps, defaultValue: 'a' } },
        { props: { items: steps, defaultValue: '__complete__' } },
        { props: { items: steps, defaultValue: 'b' } },
        { props: { items: steps, value: 'b', linear: true } },
        { props: { items: steps, defaultValue: 'a', linear: true } },
        { props: { items: steps, defaultValue: 'b', defaultCompletedValues: ['a'], linear: true } },
        { props: { items: [{ value: 'a', optional: true }, steps[1]], defaultValue: 'a' } },
        { props: { items: [steps[0], { value: 'b', disabled: true }], defaultValue: 'a' } },
        { props: { items: [{ value: 'a', invalid: true }, steps[1]], defaultValue: 'a' } },
    ],
    timer: [
        { props: {}, args: actions },
        { props: { autoStart: true }, args: actions },
    ],
    toc: [
        { props: { items: toc } },
        { props: { items: toc, defaultActiveIds: ['a'] } },
        { props: { items: toc, activeIds: ['a', 'b'] } },
    ],
};
