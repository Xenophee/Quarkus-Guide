// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import starlight from '@astrojs/starlight';
import tailwindcss from '@tailwindcss/vite';
// import starlightVersions from 'starlight-versions';
import starlightGiscus from 'starlight-giscus'

// https://astro.build/config
export default defineConfig({
    // Preserve Astro 6 whitespace and Starlight's previous CSS specificity.
    compressHTML: true,
    scopedStyleStrategy: 'where',
    // Keep the existing remark/rehype rendering pipeline for this technical migration.
    markdown: { processor: unified() },
	integrations: [
		starlight({
            plugins: [
                /*starlightVersions({
                    versions: [{ slug: '3.x' }],
                }),*/
                starlightGiscus({
                    repo: 'Xenophee/Quarkus-Guide',
                    repoId: 'R_kgDOQW1VjA',
                    category: 'Announcements',
                    categoryId: 'DIC_kwDOQW1VjM4Cx2nt',
                    inputPosition: "top",
                    lazy: true,
                    theme: {
                        light: 'light_protanopia',
                        dark: 'dark_protanopia',
                    }
                })
            ],
			title: 'Quarkus Operandi',
            favicon: '/favicon.svg',
            locales: {
                root: {
                    label: 'Français',
                    lang: 'fr',
                },
            },
            logo: {
                src: './src/assets/identity/logo-cyanotype.svg',
            },
			social: [
                { icon: 'github', label: 'GitHub', href: 'https://github.com/Xenophee' },
                { icon: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/perrine-dassonville-dev/' },
            ],
			sidebar: [
                { label: 'Avant-propos', slug: 'avant-propos' },
				/*{
					label: 'Guides',
					items: [
						// Each item here is one entry in the navigation menu.
						{ label: 'Example Guide', slug: 'guides/example' },
					],
				},*/
                {
                    label: 'Interface Web Qute',
                    items: [{ autogenerate: { directory: 'templates-qute' } }],
                    badge: { text: 'Nouveau' },
                },
				{
					label: 'Panache ORM',
					items: [{ autogenerate: { directory: 'panache-orm' } }],
				},
			],
			customCss: ['./src/styles/global.css'],
            components: {
                Hero: './src/components/Hero.astro',
                SiteTitle: './src/components/SiteTitle.astro',
                Sidebar: './src/components/Sidebar.astro',
                MarkdownContent: './src/components/MarkdownContent.astro',
                PageTitle: './src/components/PageTitle.astro',
                Search: './src/components/Search.astro',
            },
		}),
	],
	vite: {
		plugins: [tailwindcss()],
	},
});
