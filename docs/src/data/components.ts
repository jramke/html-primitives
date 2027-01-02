// The component pages, one demo each.
// `zag` names the package of @zag-js/docs whose tables the page shows.

export interface ComponentPage {
    slug: string;
    /** The class and the module the demo imports, when it is not the component's own. */
    imports?: { name: string; module: string };
    title: string;
    /** The Zag package; none for a machine of this package. */
    zag?: string;
    /** One line under the title. */
    summary: string;
    /** What the demo shows that a hand-written script rarely gets right. */
    detail: string;
    /** The state attributes of each part, besides the ones in `zag`. */
    attributes?: Record<string, Record<string, string>>;
    /** The CSS variables of each part, besides the ones in `zag`. */
    variables?: Record<string, Record<string, string>>;
}

const limit = {
    'data-at-limit': 'Present while the value is exactly `maxLength` long',
    'data-over-limit': 'Present while the value is longer than `maxLength`',
    'data-max-length-behavior': '"block" | "warn" | "invalid", while there is a `maxLength`',
};
const textControl = (control: string) => ({
    [`Root, ${control}, WordCount`]: limit,
    [`Root, ${control}, Label`]: {
        'data-invalid': 'Present when invalid',
        'data-disabled': 'Present when disabled',
    },
    [`Root, ${control}`]: { 'data-readonly': 'Present when read-only' },
    Label: { 'data-required': 'Present when required' },
});

export const components: ComponentPage[] = [
    {
        slug: 'accordion',
        title: 'Accordion',
        zag: 'accordion',
        summary: 'Sections that open and close, one or several at a time.',
        detail: 'Arrow keys move between the triggers, Home and End jump to the ends. Zag measures the content into `--height`, so it animates to its real height.',
        variables: {
            ItemContent: {
                '--height': 'The height of the content',
                '--width': 'The width of the content',
            },
        },
    },
    {
        slug: 'angle-slider',
        title: 'Angle slider',
        zag: 'angle-slider',
        summary: 'An angle, picked on a dial.',
        detail: 'Drag the thumb around the dial or use the arrow keys; it snaps to `step` and submits through a hidden input.',
    },
    {
        slug: 'avatar',
        title: 'Avatar',
        zag: 'avatar',
        summary: 'An image with a fallback.',
        detail: 'The fallback shows until the image loaded and stays when it fails to load: no broken image icon, no flash.',
    },
    {
        slug: 'button',
        title: 'Button',
        summary: 'A button with a loading state.',
        detail: 'While it loads it is disabled and its spinner shows. With `focusableWhenDisabled` it keeps the focus and uses `aria-disabled`, so a screen reader still finds it.',
        attributes: {
            Root: {
                'data-loading': 'Present while loading',
                'data-disabled': 'Present when disabled or loading',
            },
        },
    },
    {
        slug: 'checkbox',
        title: 'Checkbox',
        zag: 'checkbox',
        summary: 'A checkbox you style, with a real input for forms.',
        detail: 'A parent turns indeterminate while only some of its children are checked, and checks all of them on click.',
    },
    {
        slug: 'checkbox-group',
        title: 'Checkbox group',
        summary: 'Checkboxes that make one value, a list.',
        detail: 'Each checkbox takes its checked state and name from the group, and the others turn disabled once `maxSelectedValues` are checked. A Field around the group names and describes it.',
        attributes: {
            'Root, Label': {
                'data-disabled': 'Present when disabled',
                'data-readonly': 'Present when read-only',
                'data-invalid': 'Present when invalid',
            },
        },
    },
    {
        slug: 'clipboard',
        title: 'Clipboard',
        zag: 'clipboard',
        summary: 'Copies a value and says so.',
        detail: 'The copied state resets after a timeout, and screen readers hear the change.',
    },
    {
        slug: 'collapsible',
        title: 'Collapsible',
        zag: 'collapsible',
        summary: 'A section that opens and closes.',
        detail: 'With `collapsedHeight` it shows the start of its content while closed, and animates to the real height.',
    },
    {
        slug: 'color-picker',
        title: 'Color picker',
        zag: 'color-picker',
        summary: 'A color, picked on an area and sliders, typed or chosen from swatches.',
        detail: 'Colors are strings in the props, `#2563eb` or `hsl(…)`, and `Color`s in the browser. Each channel slider is told apart by its `data-channel`. `inline: true` shows it in the page, without a trigger.',
    },
    {
        slug: 'combobox',
        title: 'Combobox',
        zag: 'combobox',
        summary: 'An input with a list that filters while you type.',
        detail: 'The first match is highlighted and Enter picks it. When nothing matches, the empty part shows.',
    },
    {
        slug: 'calendar',
        imports: { name: 'DatePicker', module: 'html-primitives/date-picker' },
        title: 'Calendar',
        zag: 'date-picker',
        summary: 'A DatePicker with `inline: true`: the calendar in the page.',
        detail: 'The days are a list cloned from the templates of a row and a cell. They depend on today and the first day of the week of the locale, so the browser builds them when the component mounts. With `showWeekNumbers` each row starts with its week.',
    },
    {
        slug: 'date-picker',
        title: 'Date picker',
        zag: 'date-picker',
        summary: 'A date, typed or picked from a calendar.',
        detail: 'Type a date in the format of the locale or pick it; the arrow keys move by day and week, Page Up and Page Down by month. The weeks and days are cloned from the templates of a row and a cell, so they take your classes. The form gets `2026-12-24` in every locale. An empty `<select>` with `monthSelect()` or `yearSelect()` gets its options by itself. `inline: true` shows the calendar in the page, see Calendar.',
    },
    {
        slug: 'dialog',
        title: 'Dialog',
        zag: 'dialog',
        summary: 'A window over the page.',
        detail: 'Focus moves in and stays there, Escape closes it, focus returns to the trigger, and the page behind stops scrolling.',
    },
    {
        slug: 'drawer',
        title: 'Drawer',
        zag: 'drawer',
        summary: 'A panel that slides in from an edge.',
        detail: 'Swipe it to close it, with momentum; it traps the focus and locks the page scroll like a dialog.',
    },
    {
        slug: 'editable',
        title: 'Editable',
        zag: 'editable',
        summary: 'Text you edit in place.',
        detail: 'Double-click the text or press Rename; Enter saves, Escape restores what it was.',
    },
    {
        slug: 'field',
        title: 'Field',
        summary: 'A label, a control, a helper text and the errors of its value.',
        detail: 'An error text shows once you leave the field after an edit, or submit, each for the constraint it names; while one shows, the field validates again as you type. A component inside it, a Select or a Checkbox, takes its `disabled`, `required` and `name`.',
        attributes: {
            'All parts': {
                'data-invalid': 'Present while the field has an error',
                'data-valid': 'Present once the field was validated and passed',
                'data-touched': 'Present once somebody has left the field',
                'data-dirty': 'Present while the value differs from the first one',
                'data-filled': 'Present while the field has a value',
                'data-focus': 'Present while the focus is inside',
                'data-required': 'Present when required',
                'data-disabled': 'Present when disabled',
                'data-readonly': 'Present when read-only',
            },
            Root: { 'data-name': 'The name of the field' },
            Indicator: { 'data-type': 'The state it shows for' },
        },
    },
    {
        slug: 'field-array',
        title: 'Field array',
        summary: 'Rows of fields the user adds and removes.',
        detail: 'A new row is a clone of the template, `[]` in its names becomes its index. Removing a row moves the later ones up, names included, and keeps the focus on a remove trigger. Screen readers hear each change.',
        attributes: {
            AddTrigger: { 'data-disabled': 'Present at `maxItems`' },
            RemoveTrigger: { 'data-disabled': 'Present at `minItems`' },
        },
    },
    {
        slug: 'fieldset',
        title: 'Fieldset',
        zag: 'fieldset',
        summary: 'A group of fields under a legend.',
        detail: 'Disabled, it disables every field inside. Its helper and error text describe each of them.',
    },
    {
        slug: 'file-upload',
        title: 'File upload',
        zag: 'file-upload',
        summary: 'A dropzone with a list of the chosen files.',
        detail: 'Drop files or pick them. Files that do not match `accept` or exceed `maxFiles` land in a list of their own, with the reason.',
    },
    {
        slug: 'floating-panel',
        title: 'Floating panel',
        zag: 'floating-panel',
        summary: 'A window you drag, resize and minimize.',
        detail: 'It keeps inside the viewport, snaps to `gridSize`, and its size and position can be controlled.',
    },
    {
        slug: 'form',
        title: 'Form',
        summary: 'Validates its fields together and shows what came of a submit.',
        detail: "A submit with invalid fields focuses the first. `onSubmit` gets the values and returns success, an error, or a server's messages by field path, which the fields show until their value changes.",
        attributes: {
            Root: {
                'data-state': '"ready" | "invalid" | "submitting" | "success" | "error"',
                'data-submitting': 'Present while it submits',
                'data-invalid': 'Present while a field has an error',
                'data-dirty': 'Present while a value differs from the first one',
                'data-touched': 'Present once somebody has left a field',
            },
        },
    },
    {
        slug: 'gridlist',
        title: 'Grid list',
        zag: 'gridlist',
        summary: 'A list of rows with cells, to select one or more.',
        detail: 'The arrow keys move between rows and cells, Space selects. Its items come from `collection`, as in a Select.',
    },
    {
        slug: 'hover-card',
        title: 'Hover card',
        zag: 'hover-card',
        summary: 'A preview of a link, on hover and focus.',
        detail: 'It opens after a delay and stays while the pointer moves from the link into the card.',
    },
    {
        slug: 'input',
        title: 'Input',
        summary: 'A text input with a character count.',
        detail: "With `maxLengthBehavior: 'warn'` the input lets you go over `maxLength` and the count says by how much; `invalid` makes a Field around it invalid, `block` leaves it to the browser. Screen readers hear the count as you type.",
        attributes: textControl('Input'),
    },
    {
        slug: 'listbox',
        title: 'Listbox',
        zag: 'listbox',
        summary: 'A list to pick one or more items from, without a popup.',
        detail: 'The items come from `collection`, as in a Select. the arrow keys and typing move through them.',
    },
    {
        slug: 'marquee',
        title: 'Marquee',
        zag: 'marquee',
        summary: 'Content that scrolls past in a loop.',
        detail: 'With `autoFill` it repeats the content until the row is full. It pauses on hover and focus, and the copies are hidden from screen readers.',
    },
    {
        slug: 'menu',
        title: 'Menu',
        zag: 'menu',
        summary: 'A list of actions behind a button.',
        detail: 'Type a letter to jump to an item. Checkbox and radio items keep their state, and the menu flips when there is no room below.',
    },
    {
        slug: 'meter',
        title: 'Meter',
        zag: 'meter',
        summary: 'A value within a known range.',
        detail: 'A `meter` for screen readers, with the value formatted through `Intl`.',
    },
    {
        slug: 'navigation-menu',
        title: 'Navigation menu',
        zag: 'navigation-menu',
        summary: 'Site navigation with panels.',
        detail: 'The panels share one viewport, which resizes to the next panel while you move between triggers.',
    },
    {
        slug: 'number-input',
        title: 'Number input',
        zag: 'number-input',
        summary: 'A number field with steppers.',
        detail: 'It formats with `Intl`, clamps on blur, steps with the arrow keys and repeats while a button is held.',
    },
    {
        slug: 'pagination',
        title: 'Pagination',
        zag: 'pagination',
        summary: 'Pages around the current one.',
        detail: 'The ellipses follow the current page, built in the browser from a template.',
    },
    {
        slug: 'password-input',
        title: 'Password input',
        zag: 'password-input',
        summary: 'A password field that can show its value.',
        detail: 'Showing the password keeps the focus and the caret where they were.',
    },
    {
        slug: 'pin-input',
        title: 'Pin input',
        zag: 'pin-input',
        summary: 'A code, one character per field.',
        detail: 'Typing moves to the next field, Backspace to the previous one, and a pasted code fills all of them. `otp: true` lets the browser fill a one-time code.',
    },
    {
        slug: 'popover',
        title: 'Popover',
        zag: 'popover',
        summary: 'Content in a floating panel.',
        detail: 'It flips and shifts to stay in view, its arrow follows the trigger, and an outside click or Escape closes it.',
    },
    {
        slug: 'progress',
        title: 'Progress',
        zag: 'progress',
        summary: 'How far a task is.',
        detail: 'The value text is formatted with `Intl` in the locale of the page.',
    },
    {
        slug: 'qr-code',
        title: 'QR code',
        zag: 'qr-code',
        summary: 'A QR code for a value, with a download.',
        detail: 'Zag encodes the value into the pattern path. Rendered with state the server writes it; without state it shows once the component mounts.',
    },
    {
        slug: 'radio-group',
        title: 'Radio group',
        zag: 'radio-group',
        summary: 'One choice out of several.',
        detail: 'Arrow keys move the selection, and the indicator slides to the checked item.',
    },
    {
        slug: 'rating-group',
        title: 'Rating group',
        zag: 'rating-group',
        summary: 'A rating in stars.',
        detail: 'Half stars, a preview while you hover, and arrow keys that step by half.',
    },
    {
        slug: 'scroll-area',
        title: 'Scroll area',
        zag: 'scroll-area',
        summary: 'Native scrolling with scrollbars you style.',
        detail: 'The thumb can be dragged and the track pages on click, while the scrolling stays native.',
    },
    {
        slug: 'select',
        title: 'Select',
        zag: 'select',
        summary: 'A choice from a list.',
        detail: 'The list opens over the trigger with the selected item in place, as a native select does on macOS. Type a letter to jump to an item.',
    },
    {
        slug: 'signature-pad',
        title: 'Signature pad',
        zag: 'signature-pad',
        summary: 'A signature, drawn with a pointer.',
        detail: 'Zag smooths the strokes into paths; the component draws them into the `<svg>` of the segment.',
    },
    {
        slug: 'slider',
        title: 'Slider',
        zag: 'slider',
        summary: 'A value or a range on a track.',
        detail: 'The thumbs keep a minimum distance, Page Up and Page Down step by ten, and each thumb submits its own input.',
    },
    {
        slug: 'splitter',
        title: 'Splitter',
        zag: 'splitter',
        summary: 'Panels you resize by dragging the line between them.',
        detail: 'Drag or use the arrow keys on the handle; each panel keeps its minimum size.',
    },
    {
        slug: 'steps',
        title: 'Steps',
        zag: 'steps',
        summary: 'A task in steps, one at a time.',
        detail: 'Back and Next move between the steps, completed ones are marked; `linear: true` keeps the order.',
    },
    {
        slug: 'switch',
        title: 'Switch',
        zag: 'switch',
        summary: 'An on and off setting.',
        detail: 'A real checkbox submits it, and the label toggles it.',
    },
    {
        slug: 'tabs',
        title: 'Tabs',
        zag: 'tabs',
        summary: 'Panels behind a row of tabs.',
        detail: 'Arrow keys move between the tabs and skip the disabled one. The indicator slides to the selected tab.',
    },
    {
        slug: 'tags-input',
        title: 'Tags input',
        zag: 'tags-input',
        summary: 'Tags, typed and removed.',
        detail: 'Enter or a comma adds a tag, Backspace highlights and removes the last. A new tag is a clone of the `<template>` of the item, keyed by its value.',
    },
    {
        slug: 'textarea',
        title: 'Textarea',
        summary: 'A text area with a character count.',
        detail: 'Past `maxLength` it turns invalid and the count says by how much. Screen readers hear the count as you type, after a pause.',
        attributes: textControl('Textarea'),
    },
    {
        slug: 'timer',
        title: 'Timer',
        zag: 'timer',
        summary: 'A countdown or a stopwatch.',
        detail: 'It ticks without drift and its actions start, pause, resume and reset it.',
    },
    {
        slug: 'toast',
        title: 'Toast',
        imports: { name: 'Toaster', module: 'html-primitives/toaster' },
        zag: 'toast',
        summary: 'Short messages that come and go.',
        detail: 'Toasts stack and pause while you hover them or the window is hidden.',
    },
    {
        slug: 'toc',
        title: 'Table of contents',
        zag: 'toc',
        summary: 'The headings of a page, the visible one marked.',
        detail: 'It marks the headings in view while you scroll. The demo follows the headings of this page.',
    },
    {
        slug: 'toggle',
        title: 'Toggle',
        zag: 'toggle',
        summary: 'A button that stays pressed.',
        detail: 'It is a button with `aria-pressed`, so it works with the keyboard and screen readers as one.',
    },
    {
        slug: 'toggle-group',
        title: 'Toggle group',
        zag: 'toggle-group',
        summary: 'A row of toggles, one or several pressed.',
        detail: 'Tab enters the group once, arrow keys move inside it.',
    },
    {
        slug: 'toolbar',
        title: 'Toolbar',
        zag: 'toolbar',
        summary: 'A row of controls, one tab stop.',
        detail: 'Tab enters the toolbar once, the arrow keys move inside it, Home and End jump to the ends.',
    },
    {
        slug: 'tooltip',
        title: 'Tooltip',
        zag: 'tooltip',
        summary: 'A label for a control, on hover and focus.',
        detail: 'Moving from one trigger to the next opens the next tooltip at once, without the delay.',
    },
];
