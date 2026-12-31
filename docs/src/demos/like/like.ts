import { createMachine, defineComponent } from 'html-primitives';

interface LikeSchema {
    props: {
        id: string;
        /** Whether the visitor liked it before. */
        defaultLiked?: boolean;
    };
    state: 'idle' | 'liked';
    event: { type: 'TOGGLE' };
}

const machine = createMachine<LikeSchema>({
    initialState: ({ prop }) => (prop('defaultLiked') ? 'liked' : 'idle'),
    states: {
        idle: { on: { TOGGLE: { target: 'liked' } } },
        liked: { on: { TOGGLE: { target: 'idle' } } },
    },
});

export class Like extends defineComponent('like', {
    machine,
    connect({ state, send }) {
        const liked = state.matches('liked');
        return {
            liked,
            getTriggerProps: () => ({
                type: 'button',
                'aria-pressed': liked,
                onClick: () => send({ type: 'TOGGLE' }),
            }),
            getThanksProps: () => ({ hidden: !liked }),
        };
    },
}) {}
