// Runtime-derived type reference for application developers; not a standalone package.
import type { z } from 'zod';
import type { portableSchema } from '../src/lib/presenterhq/portable';
import type { configSchemas, BlockType } from '../src/lib/presenterhq/studio-schema';
export type { BlockType };
export type PortableEnvelope = z.infer<typeof portableSchema>;
export type PortableChapter = PortableEnvelope['presentation']['chapters'][number];
export type PortableBlock = PortableChapter['blocks'][number];
export type MediaReference = { $media: string } | null;
export type RuntimeBlockConfiguration<T extends BlockType> = z.infer<(typeof configSchemas)[T]>;
// Standalone consumers should use the discriminated configuration JSON Schema
// in presenterhq-block-registry-phase3.json and the full portable JSON Schema.
