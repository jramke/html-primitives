// The types of the props of a component, read from its TypeScript for the contract: Node only.
// Only the syntax: there is no type checker, and what it cannot follow the contract tries values for.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/** A node of the syntax tree, ESTree with the TypeScript nodes. */
interface Node {
    type: string;
    start: number;
    end: number;
    [key: string]: any;
}

/** The parser of Vite 8, `parseSync()`. */
export type Parse = (file: string, source: string) => { program: unknown };

/** An alias of the Vite config. */
export interface Alias {
    find: string | RegExp;
    replacement: string;
}

export interface PropTypes {
    /** The type of each prop as the contract writes it: `"small" | "large"`. */
    types: Record<string, string>;
    /** Whether these are all, `false` when the props extend a type of a package. */
    isComplete: boolean;
}

/** A node and the file its names belong to. */
interface Located {
    file: SourceFile;
    node: Node;
}

interface SourceFile {
    path: string;
    source: string;
    body: Node[];
}

const EXTENSIONS = ['', '.ts', '.tsx', '.mts', '/index.ts', '/index.tsx'];
// types that keep the members of the one they get
const SAME_MEMBERS = new Set(['Partial', 'Required', 'Readonly', 'NonNullable']);
const LISTS = new Set(['Array', 'ReadonlyArray']);
// deeper is a type that contains itself
const MAX_DEPTH = 20;

const nameOf = (node: Node | undefined): string | undefined =>
    node?.type === 'Identifier' ? node.name : (node?.value as string | undefined);
const isWrapper = (node: Node) =>
    /^(ParenthesizedExpression|TSAsExpression|TSSatisfiesExpression)$/.test(node.type);
const typeArgument = (node: Node, index = 0): Node | undefined => node.typeArguments?.params[index];

/** Every node below one, in the order of the source. */
function* walk(node: unknown): Generator<Node> {
    if (Array.isArray(node)) {
        for (const child of node) yield* walk(child);
    } else if (node && typeof node === 'object') {
        if (typeof (node as Node).type === 'string') yield node as Node;
        for (const child of Object.values(node)) yield* walk(child);
    }
}

/** Reads the types of the props of components, and remembers the files it needed for them. */
export class PropTypeReader {
    /** The files it read. */
    files = new Set<string>();
    #parsed = new Map<string, SourceFile | undefined>();
    #parse: Parse;
    #aliases: readonly Alias[];

    constructor(parse: Parse, aliases: readonly Alias[] = []) {
        this.#parse = parse;
        this.#aliases = aliases;
    }

    /**
     * The types of the props of the component called `name`, from the machine its `defineComponent()`
     * gets or from the `ZagComponent<Props, …>` it extends.
     */
    read(path: string, name: string): PropTypes | undefined {
        const file = this.#open(path);
        const props = file && this.#propsOf(file, name);
        if (!props) return undefined;
        const { members, isComplete } = this.#members(props);
        const types: Record<string, string> = {};
        for (const [prop, member] of members) types[prop] = this.#print(member);
        return { types, isComplete };
    }

    #open(path: string): SourceFile | undefined {
        if (!this.#parsed.has(path)) {
            const source = readFileSync(path, 'utf8');
            const { body } = this.#parse(path, source).program as { body: Node[] };
            this.files.add(path);
            this.#parsed.set(path, { path, source, body });
        }
        return this.#parsed.get(path);
    }

    #propsOf(file: SourceFile, name: string): Located | undefined {
        for (const node of walk(file.body)) {
            if (node.type === 'CallExpression' && nameOf(node.callee) === 'defineComponent') {
                const [first, module] = node.arguments as Node[];
                if (first?.value !== name || !module) continue;
                const machine = this.#property({ file, node: module }, 'machine');
                const schema = machine && this.#schemaOf(machine);
                return schema && this.#members(schema).members.get('props');
            }
            if (node.type.startsWith('Class') && nameOf(node.superClass) === 'ZagComponent') {
                const isNamed = (node.body.body as Node[]).some(
                    member => nameOf(member.key) === 'componentName' && member.value?.value === name
                );
                const props = (node.superTypeArguments ?? node.superTypeParameters)?.params[0];
                if (isNamed) return props && { file, node: props };
            }
        }
        return undefined;
    }

    /** The `LikeSchema` of `createMachine<LikeSchema>()`. */
    #schemaOf(machine: Located): Located | undefined {
        const { file, node } = this.#value(machine) ?? machine;
        const schema = node.type === 'CallExpression' && typeArgument(node);
        return schema ? { file, node: schema } : undefined;
    }

    /** The value behind a name, in this file or the one it is imported from. */
    #value({ file, node }: Located, depth = 0): Located | undefined {
        if (depth > MAX_DEPTH) return undefined;
        if (isWrapper(node)) return this.#value({ file, node: node.expression }, depth + 1);
        if (node.type === 'VariableDeclarator') {
            return node.init && this.#value({ file, node: node.init }, depth + 1);
        }
        if (node.type !== 'Identifier') return { file, node };
        const found = this.#declaration(file, node.name);
        return found && this.#value(found, depth + 1);
    }

    /** A property of an object, or an export where the object is `import * as like`. */
    #property(object: Located, name: string): Located | undefined {
        const value = this.#value(object);
        if (!value) return undefined;
        const { file, node } = value;
        if (node.type === 'Program') return this.#declaration(file, name, true);
        if (node.type !== 'ObjectExpression') return undefined;
        // the last one wins
        for (const property of (node.properties as Node[]).toReversed()) {
            const found =
                property.type === 'SpreadElement'
                    ? this.#property({ file, node: property.argument }, name)
                    : nameOf(property.key) === name && { file, node: property.value };
            if (found) return found;
        }
        return undefined;
    }

    /** The declaration of a name: a type, a variable, or the whole file for `import * as name`. */
    #declaration(
        file: SourceFile,
        name: string,
        exportsOnly = false,
        depth = 0
    ): Located | undefined {
        if (depth > MAX_DEPTH) return undefined;
        const from = (path: string, imported: string) => {
            const other = this.#import(file, path);
            return other && this.#declaration(other, imported, true, depth + 1);
        };
        for (const statement of file.body) {
            const isExport = statement.type.startsWith('Export');
            const declared: Node = (isExport && statement.declaration) || statement;
            const found = [declared, ...((declared.declarations as Node[]) ?? [])].find(
                node =>
                    /^(TSInterfaceDeclaration|TSTypeAliasDeclaration|VariableDeclarator)$/.test(
                        node.type
                    ) && nameOf(node.id) === name
            );
            if (found) return { file, node: found };
            if (isExport && !statement.declaration) {
                const specifier = ((statement.specifiers as Node[]) ?? []).find(
                    one => nameOf(one.exported) === name
                );
                if (specifier && statement.source) {
                    return from(statement.source.value, nameOf(specifier.local)!);
                }
                const local = specifier && nameOf(specifier.local)!;
                if (local && local !== name) {
                    return this.#declaration(file, local, false, depth + 1);
                }
                if (statement.type === 'ExportAllDeclaration' && !statement.exported) {
                    const all = from(statement.source.value, name);
                    if (all) return all;
                }
            }
            if (statement.type !== 'ImportDeclaration') continue;
            const specifier = (statement.specifiers as Node[]).find(
                one => nameOf(one.local) === name
            );
            if (!specifier) continue;
            // an import that the file exports under the same name is one of its exports
            if (specifier.type === 'ImportSpecifier') {
                return from(statement.source.value, nameOf(specifier.imported)!);
            }
            const other = this.#import(file, statement.source.value);
            return specifier.type === 'ImportNamespaceSpecifier' && other && !exportsOnly
                ? {
                      file: other,
                      node: { type: 'Program', start: 0, end: other.source.length },
                  }
                : undefined;
        }
        return undefined;
    }

    /** The file behind an import, for one of the project: by its path or an alias. */
    #import(file: SourceFile, path: string): SourceFile | undefined {
        const alias = this.#aliases.find(({ find }) =>
            typeof find === 'string'
                ? path === find || path.startsWith(find.replace(/\/?$/, '/'))
                : path.search(find) >= 0
        );
        const target = alias ? path.replace(alias.find, alias.replacement) : path;
        if (!/^(\.|\/|[A-Za-z]:)/.test(target)) return undefined;
        const base = resolve(dirname(file.path), target);
        // `./like.js` is `like.ts` in TypeScript
        const found = [base, base.replace(/\.([cm]?)js$/, '.$1ts')]
            .flatMap(one => EXTENSIONS.map(extension => one + extension))
            .find(one => /\.[cm]?tsx?$/.test(one) && existsSync(one) && statSync(one).isFile());
        return found && !found.includes('/node_modules/') ? this.#open(found) : undefined;
    }

    /** The members of an object type, and whether it could follow all of it. */
    #members(
        { file, node }: Located,
        depth = 0
    ): { members: Map<string, Located>; isComplete: boolean } {
        const members = new Map<string, Located>();
        let isComplete = depth <= MAX_DEPTH;
        if (!isComplete) return { members, isComplete };
        const add = (type: Located | undefined, takes = (_name: string) => true) => {
            const other = type && this.#members(type, depth + 1);
            isComplete &&= !!other?.isComplete;
            for (const [name, member] of other?.members ?? []) {
                if (takes(name)) members.set(name, member);
            }
        };
        const addOwn = (own: Node[]) => {
            for (const member of own) {
                const name = member.computed ? undefined : nameOf(member.key);
                if (name === undefined) isComplete = false;
                else
                    members.set(name, {
                        file,
                        node: member.typeAnnotation?.typeAnnotation ?? member,
                    });
            }
        };
        const reference = (name: string | undefined, args: Node) => {
            const argument = typeArgument(args);
            if (name && SAME_MEMBERS.has(name) && argument) return add({ file, node: argument });
            const keys = typeArgument(args, 1);
            if ((name === 'Omit' || name === 'Pick') && argument && keys) {
                const listed = this.#print({ file, node: keys }).split(' | ');
                const isPick = name === 'Pick';
                return add(
                    { file, node: argument },
                    key => listed.includes(JSON.stringify(key)) === isPick
                );
            }
            add(name ? this.#declaration(file, name) : undefined);
        };
        if (node.type === 'TSTypeLiteral') addOwn(node.members);
        else if (node.type === 'TSInterfaceDeclaration') {
            for (const parent of node.extends ?? []) reference(nameOf(parent.expression), parent);
            addOwn(node.body.body);
        } else if (node.type === 'TSTypeAliasDeclaration') add({ file, node: node.typeAnnotation });
        else if (node.type === 'TSParenthesizedType') add({ file, node: node.typeAnnotation });
        else if (node.type === 'TSIntersectionType') {
            for (const type of node.types) add({ file, node: type });
        } else if (node.type === 'TSTypeReference') reference(nameOf(node.typeName), node);
        else if (node.type === 'TSIndexedAccessType') add(this.#indexed({ file, node }, depth));
        else isComplete = false;
        return { members, isComplete };
    }

    /** The `LikeSchema['props']` of a type. */
    #indexed({ file, node }: Located, depth: number): Located | undefined {
        const key = node.indexType.literal?.value;
        if (typeof key !== 'string') return undefined;
        return this.#members({ file, node: node.objectType }, depth + 1).members.get(key);
    }

    /** The names a table or a list of the code has, for `keyof typeof SIZES`. */
    #namesIn({ file, node }: Located): string[] | undefined {
        if (node.type === 'TSParenthesizedType') {
            return this.#namesIn({ file, node: node.typeAnnotation });
        }
        if (node.type !== 'TSTypeQuery') return undefined;
        const value = this.#value({ file, node: node.exprName })?.node;
        const names: unknown[] | undefined =
            value?.type === 'ObjectExpression'
                ? value.properties.map((one: Node) => (one.computed ? undefined : nameOf(one.key)))
                : value?.type === 'ArrayExpression'
                  ? value.elements.map((one: Node | null) => one?.value)
                  : undefined;
        return names?.every(name => typeof name === 'string') ? names : undefined;
    }

    /** A type as the contract writes it, with the names of the project replaced by what they are. */
    #print({ file, node }: Located, depth = 0): string {
        const print = (type: Node) => this.#print({ file, node: type }, depth + 1);
        const asIs = file.source.slice(node.start, node.end).replace(/\s+/g, ' ');
        const union = (types: string[]) =>
            [...new Set(types.flatMap(type => (type.includes('=>') ? type : type.split(' | '))))]
                .filter(type => type !== 'undefined')
                .join(' | ');
        const list = (type: string) => (type.includes(' ') ? `(${type})[]` : `${type}[]`);
        const names = (type: Node) =>
            this.#namesIn({ file, node: type })
                ?.map(name => JSON.stringify(name))
                .join(' | ');
        if (depth > MAX_DEPTH) return asIs;
        switch (node.type) {
            case 'TSUnionType':
                return union(node.types.map(print));
            case 'TSParenthesizedType':
                return print(node.typeAnnotation);
            case 'TSLiteralType':
                return typeof node.literal.value === 'string'
                    ? JSON.stringify(node.literal.value)
                    : asIs;
            case 'TSArrayType':
                return list(print(node.elementType));
            case 'TSTypeOperator':
                if (node.operator === 'readonly') return print(node.typeAnnotation);
                return (node.operator === 'keyof' && names(node.typeAnnotation)) || asIs;
            case 'TSIndexedAccessType': {
                const isEntry = node.indexType.type === 'TSNumberKeyword';
                const member = isEntry ? undefined : this.#indexed({ file, node }, depth);
                if (member) return this.#print(member, depth + 1);
                return (isEntry && names(node.objectType)) || asIs;
            }
            case 'TSMethodSignature':
                return '() => void';
            case 'TSTypeReference': {
                const name = nameOf(node.typeName);
                const argument = typeArgument(node);
                if (name && LISTS.has(name) && argument) return list(print(argument));
                if (name === 'NonNullable' && argument) {
                    return print(argument).replace(/ \| null$|^null \| /, '');
                }
                const found = name && this.#declaration(file, name);
                return found && found.node.type === 'TSTypeAliasDeclaration'
                    ? this.#print({ file: found.file, node: found.node.typeAnnotation }, depth + 1)
                    : asIs;
            }
            default:
                return asIs;
        }
    }
}
