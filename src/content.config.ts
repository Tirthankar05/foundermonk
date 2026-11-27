import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const journal = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/journal' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    author: z.string(),
    tags: z.array(z.string()).min(1),
    illustration: z.enum(['compass', 'paper-plane', 'table']),
    order: z.number().int(),
  }),
});

export const collections = { journal };
