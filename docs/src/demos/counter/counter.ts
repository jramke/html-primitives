// The component: defineComponent() does the rest, as for the Zag packages of the library.
import { defineComponent } from '@croquis/ui';
import { connect, machine } from './counter.machine';

export class Counter extends defineComponent(
    'counter',
    { machine, connect },
    {
        texts: { value: api => String(api.value) },
    }
) {}
