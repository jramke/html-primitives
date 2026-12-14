import type { Scope } from '@zag-js/core';
import { parts } from './form.anatomy';

// `null` on the server, which renders the form without one
export const getFormEl = (scope: Scope) =>
    typeof document === 'undefined'
        ? null
        : (scope.query(scope.selector(parts.root)) as HTMLFormElement | null);
