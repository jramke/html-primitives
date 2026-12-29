import type { ScrollArea } from 'html-primitives/scroll-area';
import { createContext } from '../context';

export const context =
    createContext<ReturnType<typeof ScrollArea.ssr<ScrollArea>>>('ScrollArea.Root');
