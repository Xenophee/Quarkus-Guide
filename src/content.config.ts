import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
// import { docsVersionsLoader } from 'starlight-versions/loader';

export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema({
            extend: z.object({
                giscus: z.boolean().optional().default(true),
                lead: z.string().trim().min(1).optional(),
                level: z.enum(['fundamental', 'intermediate', 'advanced']).optional(),
                prerequisites: z.array(z.string().regex(/^[^/\s]+(?:\/[^/\s]+)*$/, 'Identifiant docs sans slash initial/final')).optional(),
            })
        }) }),
    // versions: defineCollection({ loader: docsVersionsLoader() }),
};
