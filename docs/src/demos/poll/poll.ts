import { createAnatomy, createMachine, defineComponent } from 'html-primitives';

const anatomy = createAnatomy('poll', [
    'root',
    'question',
    'option',
    'result',
    'total',
    'changeTrigger',
]);

interface PollProps {
    id: string;
    /** The votes so far, by option, with the one of the visitor if there is one. */
    votes: Record<string, number>;
    /** What the visitor voted for before. */
    defaultValue?: string | null;
    onVote?: (details: { value: string }) => void;
}

interface PollSchema {
    state: 'open' | 'voted';
    props: PollProps;
    context: { value: string | null };
    event: { type: 'VOTE'; value: string } | { type: 'CHANGE' };
    action: 'setValue' | 'clearValue' | 'notify' | 'focusOption';
}

const optionId = (id: string, value: string | null) => `${id}:option:${value}`;

const machine = createMachine<PollSchema>({
    context: ({ prop, bindable }) => ({
        value: bindable<string | null>(() => ({ defaultValue: prop('defaultValue') ?? null })),
    }),
    initialState: ({ prop }) => (prop('defaultValue') ? 'voted' : 'open'),
    states: {
        open: {
            on: { VOTE: { target: 'voted', actions: ['setValue', 'notify'] } },
        },
        voted: {
            on: { CHANGE: { target: 'open', actions: ['focusOption', 'clearValue'] } },
        },
    },
    implementations: {
        actions: {
            setValue: ({ context, event }) => context.set('value', event.value),
            clearValue: ({ context }) => context.set('value', null),
            notify: ({ event, prop }) => prop('onVote')?.({ value: event.value }),
            // the button hides, so the focus goes back to the options
            focusOption: ({ context, scope }) =>
                scope.getById(optionId(scope.id!, context.get('value')))?.focus(),
        },
    },
});

export class Poll extends defineComponent(
    'poll',
    {
        anatomy,
        machine,
        connect({ state, context, prop, send, scope }) {
            const value = context.get('value');
            const voted = state.matches('voted');
            const questionId = `${scope.id}:question`;

            // the vote of the visitor counts where it is now, not where it was when the page was rendered
            const votes = { ...prop('votes') };
            const before = prop('defaultValue');
            if (before) votes[before] -= 1;
            if (value) votes[value] += 1;
            const total = Object.values(votes).reduce((sum, count) => sum + count, 0);
            const percentOf = (option: string) =>
                total > 0 ? Math.round((votes[option] / total) * 100) : 0;

            return {
                value,
                voted,
                total,
                percentOf,
                getRootProps: () => ({
                    role: 'group',
                    'aria-labelledby': questionId,
                }),
                getQuestionProps: () => ({ id: questionId }),
                getOptionProps: (option: { value: string }) => ({
                    id: optionId(scope.id!, option.value),
                    type: 'button',
                    'data-value': option.value,
                    'aria-pressed': option.value === value,
                    'aria-disabled': voted,
                    style: { '--percent': voted ? `${percentOf(option.value)}%` : '0%' },
                    onClick: () => send({ type: 'VOTE', value: option.value }),
                }),
                getResultProps: (option: { value: string }) => ({
                    'data-value': option.value,
                    hidden: !voted,
                }),
                // a live region, so a screen reader notices that the vote was counted
                getTotalProps: () => ({ 'aria-live': 'polite' }),
                getChangeTriggerProps: () => ({
                    type: 'button',
                    hidden: !voted,
                    onClick: () => send({ type: 'CHANGE' }),
                }),
            };
        },
    },
    {
        texts: {
            result: (api, { value }) => `${api.percentOf(value as string)} %`,
            total: api => `${api.total} votes`,
        },
    }
) {}
