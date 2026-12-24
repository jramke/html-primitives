import { createAnatomy } from '@zag-js/anatomy';
import { createMachine, type EventObject, type Service } from '@zag-js/core';
import { createProps, type NormalizeProps, type PropTypes } from '@zag-js/types';

export const anatomy = createAnatomy('like', ['trigger', 'thanks']);
const parts = anatomy.build();

export interface LikeProps {
    id: string;
    /** Whether the visitor liked it before. */
    defaultLiked?: boolean;
}

export const props = createProps<LikeProps>()(['id', 'defaultLiked']);

interface LikeSchema {
    state: 'idle' | 'liked';
    props: LikeProps;
    event: EventObject;
}

export const machine = createMachine<LikeSchema>({
    initialState: ({ prop }) => (prop('defaultLiked') ? 'liked' : 'idle'),
    states: {
        idle: { on: { TOGGLE: { target: 'liked' } } },
        liked: { on: { TOGGLE: { target: 'idle' } } },
    },
});

export function connect<T extends PropTypes>(
    { state, send, scope }: Service<LikeSchema>,
    normalize: NormalizeProps<T>
) {
    const liked = state.matches('liked');
    return {
        liked,
        getTriggerProps: () =>
            normalize.button({
                ...parts.trigger.attrs(scope.id),
                type: 'button',
                'aria-pressed': liked,
                onClick: () => send({ type: 'TOGGLE' }),
            }),
        getThanksProps: () =>
            normalize.element({ ...parts.thanks.attrs(scope.id), hidden: !liked }),
    };
}
