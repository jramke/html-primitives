// What only the browser knows about the first state of a component: the place of an indicator, the
// size of a thumb, today. Written before each frame while the page parses, until the components
// mount and do it themselves. No Zag import: it goes inline into the head.

import { measure as avatar } from '../components/avatar/avatar.measure';
import { measure as datePicker } from '../components/date-picker/date-picker.measure';
import { measure as marquee } from '../components/marquee/marquee.measure';
import { measure as radioGroup } from '../components/radio-group/radio-group.measure';
import { measure as slider } from '../components/slider/slider.measure';
import { measure as tabs } from '../components/tabs/tabs.measure';
import { Hydrator } from '../core/hydrator';
import { BLOCK_SELECTOR, own, store, type HydrationData } from '../core/store';

/** Writes what the server could not know onto the parts of one instance. It can run again and again. */
export type Measure = (parts: Hydrator, props: Record<string, any>) => void;

const measures: Record<string, Measure> = { avatar, datePicker, marquee, radioGroup, slider, tabs };

// the blocks stay in the page: the components read and remove them when they mount
const blocks = new WeakMap<Element, Partial<HydrationData>>();

function read(block: Element): Partial<HydrationData> {
    let data = blocks.get(block);
    if (!data) {
        try {
            data = JSON.parse(block.textContent || '{}') as Partial<HydrationData>;
        } catch {
            // its text is still arriving, or it is broken, which the components report
            return {};
        }
        blocks.set(block, data);
    }
    return data;
}

/** Measures every instance in the page that is not mounted. */
export function measurePage(): void {
    for (const block of document.querySelectorAll(BLOCK_SELECTOR)) {
        for (const [name, entries] of Object.entries(read(block).components ?? {})) {
            // `ui:tabs`, the Tabs of a collection, measures as Tabs
            const measure = own(measures, name.slice(name.indexOf(':') + 1));
            if (!measure) continue;
            for (const [id, entry] of Object.entries(entries)) {
                if (entry.stencil || own(own(store().instances, name), id)) continue;
                measure(new Hydrator(name, id), entry.props);
            }
        }
    }
}

/** Measures before every frame until the page is parsed, and again once its fonts loaded. */
export function startMeasuring(): void {
    const frame = () => {
        measurePage();
        if (document.readyState === 'loading') requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    void document.fonts?.ready.then(measurePage);
}
