// The props `mountAll()`, `mount()` and `collector.add()` know. Never run: `pnpm types` checks it.
import { expectTypeOf } from 'vitest';
import { getHydrationData, getInstance, mount, mountAll, type CollectionWire } from '../src';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { Field } from '../src/components/field/field';
import { Select } from '../src/components/select/select';
import { Tabs } from '../src/components/tabs/tabs';
import { createCollector } from '../src/ssr';

declare module '../src/core/hydration-props' {
    interface HydrationProps {
        'shop:storeMap': { zoom: number };
    }
}

// a class: its own props, without what JSON cannot carry
mountAll(Tabs, ({ props }) => {
    expectTypeOf(props.id).toEqualTypeOf<string>();
    expectTypeOf(props.defaultValue).toEqualTypeOf<string | null | undefined>();
    expectTypeOf(props).not.toHaveProperty('onValueChange');
    expectTypeOf(props).not.toHaveProperty('parts');
    return new Tabs(props).init();
});
mountAll(Select, ({ props }) => {
    expectTypeOf(props.collection).toEqualTypeOf<CollectionWire<any> | undefined>();
    return new Select(props).init();
});
mountAll(DatePicker, ({ props }) => {
    expectTypeOf(props.defaultValue).toEqualTypeOf<string[] | undefined>();
    return new DatePicker(props).init();
});
// a prop the constructor requires is there
mountAll(Field, ({ props }) => {
    expectTypeOf(props.name).toEqualTypeOf<string>();
    return new Field(props).init();
});
// @ts-expect-error without a return, the instance would start a second time later
mountAll(Tabs, ({ props }) => void new Tabs(props).init());
expectTypeOf(mount(Tabs, 'product')).toEqualTypeOf<Tabs | undefined>();
expectTypeOf(getInstance(Tabs, 'product')).toEqualTypeOf<Tabs | undefined>();
expectTypeOf(getHydrationData(Tabs, 'a')!.props.defaultValue).toEqualTypeOf<
    string | null | undefined
>();

// a name in `HydrationProps`: the same props on the server and in the browser
const collector = createCollector();
collector.add('shop:storeMap', { props: { id: 'berlin', zoom: 12 } });
// @ts-expect-error zoom is a number
collector.add('shop:storeMap', { props: { id: 'hamburg', zoom: '12' } });
// @ts-expect-error zoom is missing
collector.add('shop:storeMap', { props: { id: 'hamburg' } });
mountAll('shop:storeMap', ({ props }) => {
    expectTypeOf(props.id).toEqualTypeOf<string>();
    expectTypeOf(props.zoom).toEqualTypeOf<number>();
    expectTypeOf(props).not.toHaveProperty('zom');
});

// any other name stays open
collector.add('announcement', { props: { id: 'summer-sale', until: 'Sunday' } });
mountAll('announcement', ({ props }) => {
    expectTypeOf(props.id).toEqualTypeOf<string>();
    expectTypeOf(props.until).toBeAny();
});
mountAll('ui:tabs', ({ props }) => new Tabs(props).init());
