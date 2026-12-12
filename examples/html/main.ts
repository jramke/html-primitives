import { debug, mountAll, Template } from 'vanilla-primitives';
import { Accordion } from 'vanilla-primitives/accordion';
import { Switch } from 'vanilla-primitives/switch';
import { Tabs } from 'vanilla-primitives/tabs';

// the hydration data and instances on window.vanillaPrimitives, for the console
debug();

mountAll('accordion', ({ props }) => new Accordion(props).init());
mountAll('tabs', ({ props }) => new Tabs(props).init());
mountAll('switch', ({ props }) => new Switch(props).init());

// every click clones the row: its switch gets an id of its own and the name `items[<n>]`
let count = 0;
document.querySelector('#add')!.addEventListener('click', () => {
    const template = document.querySelector<HTMLTemplateElement>('#row')!;
    const row = new Template(template, { value: String(count) });
    row.root.querySelector('[data-switch-label]')!.textContent = `Item ${++count}`;
    document.querySelector('#rows')!.append(row);
});
