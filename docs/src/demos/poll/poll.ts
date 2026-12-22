import { defineComponent } from 'html-primitives';
import { connect, machine, props } from './poll.machine';

export class Poll extends defineComponent(
    'poll',
    { machine, connect, props },
    {
        texts: {
            result: (api, { value }) => `${api.percentOf(value as string)} %`,
            total: api => `${api.total} votes`,
        },
    }
) {}
