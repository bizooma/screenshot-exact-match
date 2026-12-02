import { getBlockDefinition } from "@/lib/presenterhq/block-registry";
import type { BlockType } from "@/lib/presenterhq/studio-schema";
import { BlockEditor } from "./block-editor";
import { BlockView } from "./content-renderer";
export function contentBlockDefinition(type:BlockType){return {...getBlockDefinition(type),EditingComponent:BlockEditor,RenderingComponent:BlockView};}