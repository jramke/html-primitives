// The component pages: one demo each, rendered with state in Node (an Astro file) and the same as
// a Twig template, rendered without state.
// `zag` names the package of @zag-js/docs whose tables the page shows.

export interface ComponentPage {
    slug: string;
    /** The class and the module the demo imports, when it is not the component's own. */
    imports?: { name: string; module: string };
    title: string;
    zag: string;
    /** One line under the title. */
    summary: string;
    /** What the demo shows that a hand-written script rarely gets right. */
    detail: string;
}

export const components: ComponentPage[] = [
    {
        slug: 'accordion',
        title: 'Accordion',
        zag: 'accordion',
        summary: 'Sections that open and close, one or several at a time.',
        detail: 'Arrow keys move between the triggers, Home and End jump to the ends. Zag measures the content into `--height`, so it animates to its real height.',
    },
    {
        slug: 'avatar',
        title: 'Avatar',
        zag: 'avatar',
        summary: 'An image with a fallback.',
        detail: 'The fallback shows until the image loaded and stays when it fails to load: no broken image icon, no flash.',
    },
    {
        slug: 'checkbox',
        title: 'Checkbox',
        zag: 'checkbox',
        summary: 'A checkbox you style, with a real input for forms.',
        detail: 'A parent turns indeterminate while only some of its children are checked, and checks all of them on click.',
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
        slug: 'combobox',
        title: 'Combobox',
        zag: 'combobox',
        summary: 'An input with a list that filters while you type.',
        detail: 'The first match is highlighted and Enter picks it. When nothing matches, the empty part shows.',
    },
    {
        slug: 'date-picker',
        title: 'Date picker',
        zag: 'date-picker',
        summary: 'A date, typed or picked from a calendar.',
        detail: 'Type a date in the format of the locale or pick it; the arrow keys move by day and week, Page Up and Page Down by month. The grid is cloned from one row and one cell, so it takes your classes. `inline: true` shows the calendar in the page.',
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
        slug: 'file-upload',
        title: 'File upload',
        zag: 'file-upload',
        summary: 'A dropzone with a list of the chosen files.',
        detail: 'Drop files or pick them. Files that do not match `accept` or exceed `maxFiles` land in a list of their own, with the reason.',
    },
    {
        slug: 'hover-card',
        title: 'Hover card',
        zag: 'hover-card',
        summary: 'A preview of a link, on hover and focus.',
        detail: 'It opens after a delay and stays while the pointer moves from the link into the card.',
    },
    {
        slug: 'marquee',
        title: 'Marquee',
        zag: 'marquee',
        summary: 'Content that scrolls past in a loop.',
        detail: 'With `autoFill` it repeats the content until the row is full, measured before the component mounts. It pauses on hover and focus, and the copies are hidden from screen readers.',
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
        slug: 'slider',
        title: 'Slider',
        zag: 'slider',
        summary: 'A value or a range on a track.',
        detail: 'The thumbs keep a minimum distance, Page Up and Page Down step by ten, and each thumb submits its own input.',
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
        slug: 'toast',
        title: 'Toast',
        imports: { name: 'Toaster', module: 'vanilla-primitives/toaster' },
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
        slug: 'tooltip',
        title: 'Tooltip',
        zag: 'tooltip',
        summary: 'A label for a control, on hover and focus.',
        detail: 'Moving from one trigger to the next opens the next tooltip at once, without the delay.',
    },
];
