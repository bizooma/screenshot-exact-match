import { describe,it,expect } from 'vitest';
import { exportPortable,preparePortable } from '@/lib/presenterhq/portable';
import { newChapter,blockTypes,type PresentationDocument } from '@/lib/presenterhq/studio-schema';
import { createBlock } from '@/lib/presenterhq/block-registry';
function sample(){const chapter=newChapter('Sample');chapter.blocks=blockTypes.map(createBlock);chapter.narration.script='Private script';return {title:'Portable sample',subtitle:'',description:'',branding:{},chapters:[chapter] as [typeof chapter]} satisfies PresentationDocument;}
describe('portable contract',()=>{
 it('round trips all block types with fresh IDs and reset signoffs',()=>{const doc=sample();doc.chapters[0].signoff.content=true;const result=preparePortable(JSON.stringify(exportPortable(doc)));expect(result.document.chapters[0]?.blocks.map(b=>b.type)).toEqual([...blockTypes]);expect(result.document.chapters[0]?.id).not.toBe(doc.chapters[0].id);expect(result.document.chapters[0]?.signoff.content).toBe(false);expect(result.document.chapters[0]?.narration.script).toBe('Private script');});
 it('rejects invalid JSON',()=>expect(()=>preparePortable('{')).toThrow('Invalid JSON'));
 it('rejects ownership injection',()=>{const v={...exportPortable(sample()),organizationId:crypto.randomUUID()};expect(()=>preparePortable(JSON.stringify(v))).toThrow();});
 it('rejects unsupported versions',()=>expect(()=>preparePortable(JSON.stringify({...exportPortable(sample()),formatVersion:'2.0.0'}))).toThrow());
 it('rejects duplicate portable keys',()=>{const v=exportPortable(sample());const chapter=v.presentation.chapters[0];if(!chapter||!chapter.blocks[0])throw new Error('Missing sample');chapter.blocks[0].key=chapter.key;expect(()=>preparePortable(JSON.stringify(v))).toThrow('Duplicate');});
 it('rewrites valid cue references',()=>{const doc=sample(),c=doc.chapters[0];const b=c.blocks[0];if(!b)throw new Error('Missing block');c.narration.cues=[{id:crypto.randomUUID(),time:4,blockId:b.id,action:'reveal'}];const r=preparePortable(JSON.stringify(exportPortable(doc)));expect(r.document.chapters[0]?.narration.cues[0]?.blockId).toBe(r.document.chapters[0]?.blocks[0]?.id);});
 it('rejects unknown cue references',()=>{const v=exportPortable(sample());const c=v.presentation.chapters[0];if(!c)throw new Error('Missing chapter');c.narration.cues=[{key:'cue-x',time:0,blockKey:'missing',action:'reveal'}];expect(()=>preparePortable(JSON.stringify(v))).toThrow('Unknown cue');});
 it('persists precise placeholder locations while runtime asset is null',()=>{const v=exportPortable(sample());v.media=[{key:'cover',kind:'image',description:'Cover',altText:'',fileName:'',imagePrompt:'',videoPrompt:'',required:false}];v.presentation.coverAssetId={$media:'cover'};const r=preparePortable(JSON.stringify(v));expect(r.document.coverAssetId).toBeNull();expect(r.usages[0]).toMatchObject({chapterId:null,blockId:null,propertyPath:['coverAssetId'],mediaKey:'cover'});});
 it('rejects internal asset UUIDs',()=>{const v=exportPortable(sample()) as unknown as {presentation:{coverAssetId:unknown}};v.presentation.coverAssetId=crypto.randomUUID();expect(()=>preparePortable(JSON.stringify(v))).toThrow();});
 it('enforces the 2MB limit',()=>expect(()=>preparePortable(' '.repeat(2000001))).toThrow('2,000,000'));
 it('published-only export excludes scripts and notes',()=>{const v=exportPortable(sample(),{media:[],usages:[],notes:[{target:null,note:'Private',kind:'general'}]},true);expect(v.productionNotes).toEqual([]);expect(v.presentation.chapters[0]?.narration.script).toBe('');});
});
