import { components } from './components';

/** The groups of pages, for the navigation and llms.txt. */
export const nav = [
    {
        label: 'Overview',
        links: [
            { href: '/why', label: 'Why' },
            { href: '/install', label: 'Install' },
            { href: '/lifecycle', label: 'How it works' },
        ],
    },
    {
        label: 'Guides',
        links: [
            { href: '/connectors', label: 'Any server language' },
            { href: '/contract', label: 'The contract' },
            { href: '/design-system', label: 'Your design system' },
            { href: '/forms', label: 'Forms' },
            { href: '/translations', label: 'Translations' },
            { href: '/composition', label: 'Composition' },
            { href: '/styling', label: 'Styling' },
            { href: '/templates', label: 'Templates' },
            { href: '/custom-components', label: 'Custom components' },
            { href: '/todo-app', label: 'A todo app' },
        ],
    },
    {
        label: 'Reference',
        links: [
            { href: '/api/browser', label: 'In the browser' },
            { href: '/api/server', label: 'On the server' },
            { href: '/api/define-component', label: 'Define a component' },
            { href: '/api/vite', label: 'Vite plugin' },
        ],
    },
    {
        label: 'Components',
        links: components.map(page => ({ href: `/components/${page.slug}`, label: page.title })),
    },
];
