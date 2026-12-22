import { createAnatomy } from '@zag-js/anatomy';
import { createMachine, type EventObject, type Service } from '@zag-js/core';
import { createProps, type NormalizeProps, type PropTypes } from '@zag-js/types';

const parts = createAnatomy('quiz', [
    'root',
    'question',
    'answer',
    'feedback',
    'explanation',
    'retryTrigger',
]).build();

export interface QuizProps {
    id: string;
    /** The value of the right answer. */
    correct: string;
    /** The answer somebody gave before, if there is one. */
    defaultValue?: string | null;
    onAnswer?: (details: { value: string; correct: boolean }) => void;
}

export const props = createProps<QuizProps>()(['id', 'correct', 'defaultValue', 'onAnswer']);

interface QuizSchema {
    state: 'asking' | 'answered';
    props: QuizProps;
    context: { value: string | null };
    event: EventObject;
    action: string;
}

const answerId = (id: string, value: string | null) => `${id}:answer:${value}`;

export const machine = createMachine<QuizSchema>({
    context: ({ prop, bindable }) => ({
        value: bindable<string | null>(() => ({ defaultValue: prop('defaultValue') ?? null })),
    }),
    initialState: ({ prop }) => (prop('defaultValue') ? 'answered' : 'asking'),
    states: {
        asking: {
            on: { ANSWER: { target: 'answered', actions: ['setValue', 'notify'] } },
        },
        answered: {
            on: { RETRY: { target: 'asking', actions: ['focusAnswer', 'clearValue'] } },
        },
    },
    implementations: {
        actions: {
            setValue: ({ context, event }) => context.set('value', event.value),
            clearValue: ({ context }) => context.set('value', null),
            notify: ({ event, prop }) =>
                prop('onAnswer')?.({
                    value: event.value,
                    correct: event.value === prop('correct'),
                }),
            // the retry button hides, so the focus goes back to the answers
            focusAnswer: ({ context, scope }) =>
                scope.getById(answerId(scope.id!, context.get('value')))?.focus(),
        },
    },
});

export function connect<T extends PropTypes>(
    { state, context, prop, send, scope }: Service<QuizSchema>,
    normalize: NormalizeProps<T>
) {
    const value = context.get('value');
    const answered = state.matches('answered');
    const questionId = `${scope.id}:question`;

    return {
        value,
        answered,
        getRootProps: () =>
            normalize.element({
                ...parts.root.attrs(scope.id),
                role: 'group',
                'aria-labelledby': questionId,
            }),
        getQuestionProps: () =>
            normalize.element({ ...parts.question.attrs(scope.id), id: questionId }),
        getAnswerProps: (answer: { value: string }) => {
            const chosen = answer.value === value;
            const right = answer.value === prop('correct');
            return normalize.button({
                ...parts.answer.attrs(scope.id),
                id: answerId(scope.id!, answer.value),
                type: 'button',
                'data-value': answer.value,
                'data-state': answered && right ? 'correct' : chosen ? 'wrong' : undefined,
                'aria-pressed': chosen,
                'aria-disabled': answered,
                onClick: () => send({ type: 'ANSWER', value: answer.value }),
            });
        },
        // a live region, so a screen reader reads the explanation that appears in it
        getFeedbackProps: () =>
            normalize.element({ ...parts.feedback.attrs(scope.id), 'aria-live': 'polite' }),
        getExplanationProps: (answer: { value: string }) =>
            normalize.element({
                ...parts.explanation.attrs(scope.id),
                'data-value': answer.value,
                hidden: answer.value !== value,
            }),
        getRetryTriggerProps: () =>
            normalize.button({
                ...parts.retryTrigger.attrs(scope.id),
                type: 'button',
                hidden: !answered,
                onClick: () => send({ type: 'RETRY' }),
            }),
    };
}
