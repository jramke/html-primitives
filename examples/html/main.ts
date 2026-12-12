import { debug, mountAll, Template } from 'vanilla-primitives';
import { Accordion } from 'vanilla-primitives/accordion';
import { Switch } from 'vanilla-primitives/switch';
import { Tabs } from 'vanilla-primitives/tabs';

// the hydration data and instances on window.vanillaPrimitives, for the console
debug();

mountAll('accordion', ({ props }) => new Accordion(props).init());
mountAll('tabs', ({ props }) => new Tabs(props).init());
mountAll('switch', ({ props }) => new Switch(props).init());

// A component of the page itself, without a machine or a class: its parts are found like those of
// any other. Every click clones the row, whose switch gets an id of its own and the name `items[<n>]`.
mountAll('rowList', ({ createHydrator }) => {
    const parts = createHydrator();
    const template = parts.query<HTMLTemplateElement>('template')!;
    let count = 0;
    parts.query('trigger')!.addEventListener('click', () => {
        const row = new Template(template, { value: String(count) });
        parts.query('label', row)!.textContent = `Item ${++count}`;
        parts.query('list')!.append(row);
    });
});
