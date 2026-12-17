/** Starlight supplies this virtual module at build time; its internal ambient
 * declarations are not exported to consumer projects. Only consume this field. */
declare module 'virtual:starlight/project-context' {
    const project: { trailingSlash: 'always' | 'never' | 'ignore' };
    export default project;
}
