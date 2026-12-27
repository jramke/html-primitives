import { defineComponent } from 'html-primitives';
import { anatomy, connect, machine, props } from './poll.machine';

export class Poll extends defineComponent(
    'poll',
    { anatomy, machine, connect, props },
    {
        texts: {
            result: (api, { value }) => `${api.percentOf(value as string)} %`,
            total: api => `${api.total} votes`,
        },
    }
) {}
