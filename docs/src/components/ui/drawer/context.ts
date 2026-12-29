import type { Dialog } from 'html-primitives/dialog';
import { createContext } from '../context';

export const context = createContext<ReturnType<typeof Dialog.ssr<Dialog>>>('Drawer.Root');
