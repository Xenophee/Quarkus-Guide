/* Native Vite modules used by the SiteTitle override. Starlight 0.43 exposes
   these at runtime but does not publish their ambient declarations to projects. */
declare module 'virtual:starlight/user-config' {
    const config: import('@astrojs/starlight/types').StarlightConfig;
    export default config;
}
declare module 'virtual:starlight/user-images' {
    export const logos: {
        dark?: import('astro').ImageMetadata;
        light?: import('astro').ImageMetadata;
    };
}
