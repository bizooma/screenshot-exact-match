import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {preparePortable,exportPortable} from '@/lib/presenterhq/portable';
import {blockTypes,newChapter} from '@/lib/presenterhq/studio-schema';
import {createBlock} from '@/lib/presenterhq/block-registry';
import {chapterReadiness} from '@/lib/presenterhq/readiness';
import {portableJsonSchema} from '@/lib/presenterhq/portable-contract';
describe('Phase 3 canonical contract',()=>{
 it('imports the downloadable sample with every supported block type',()=>{const result=preparePortable(readFileSync('docs/presenterhq-sample-portable-presentation.json','utf8'));expect(new Set(result.document.chapters.flatMap(c=>c.blocks.map(b=>b.type)))).toEqual(new Set(blockTypes));expect(result.document.chapters.length).toBe(4);expect(result.usages.length).toBe(6);});
 it('tracks all six interactive types in chapter readiness',()=>{const c=newChapter();c.blocks=['calculator','diagram','initiative_selector','roadmap','tabs','feedback'].map(t=>createBlock(t as typeof blockTypes[number]));expect(chapterReadiness(c).find(x=>x.area==='interactive')?.status).toBe('in_progress');});
 it('exports video assets as video placeholders regardless of title',()=>{const c=newChapter();const b=createBlock('video');b.config['assetId']=crypto.randomUUID();b.config['title']='Overview';c.blocks=[b];const result=exportPortable({title:'Video',subtitle:'',description:'',branding:{},chapters:[c]});expect(result.media[0]?.kind).toBe('video');expect(()=>preparePortable(JSON.stringify(result))).not.toThrow();});
 it('documents 21 discriminated configurations in the canonical JSON schema',()=>{const s=portableJsonSchema() as {properties:{presentation:{properties:{chapters:{items:{properties:{blocks:{items:{oneOf:unknown[]}}}}}}}}};expect(s.properties.presentation.properties.chapters.items.properties.blocks.items.oneOf.length).toBe(21);});
});
