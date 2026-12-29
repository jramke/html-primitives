import type { Tooltip } from 'html-primitives/tooltip';
import { createContext } from '../context';

export const context = createContext<ReturnType<typeof Tooltip.ssr<Tooltip>>>('Tooltip.Root');
