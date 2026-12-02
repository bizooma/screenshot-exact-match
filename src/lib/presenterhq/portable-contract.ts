import { z } from 'zod';
import { portableSchema } from './portable';
import { blockTypes, configSchemas } from './studio-schema';
import { blockRegistry } from './block-registry';

type Schema = Record<string, unknown>;
const reference:Schema={anyOf:[{type:'object',properties:{$media:{type:'string',pattern:'^[a-z0-9][a-z0-9_-]{0,63}$'}},required:['$media'],additionalProperties:false},{type:'null'}]};
function portableConfig(value:unknown):unknown {
  if(Array.isArray(value))return value.map(portableConfig);
  if(!value||typeof value!=='object')return value;
  const out:Schema=Object.fromEntries(Object.entries(value).map(([k,v])=>[k,portableConfig(v)]));
  const props=out['properties'];
  if(props&&typeof props==='object'&&!Array.isArray(props)){
    const p=props as Schema;out['additionalProperties']=false;
    for(const k of Object.keys(p))if(/AssetId$|^assetId$/.test(k))p[k]=structuredClone(reference);
  }
  return out;
}
export function portableConfigurationSchema(type:typeof blockTypes[number]):Schema {
  return portableConfig(z.toJSONSchema(configSchemas[type],{io:'input',unrepresentable:'any'})) as Schema;
}
export function portableJsonSchema():Schema {
  const root=structuredClone(z.toJSONSchema(portableSchema,{io:'input',unrepresentable:'any'})) as Schema;
  const props=root['properties'] as Schema;
  const presentation=props['presentation'] as Schema;
  const chapters=(presentation['properties'] as Schema)['chapters'] as Schema;
  const chapter=chapters['items'] as Schema;
  const blocks=(chapter['properties'] as Schema)['blocks'] as Schema;
  const base=blocks['items'] as Schema;
  blocks['items']={oneOf:blockTypes.map(type=>({...base,properties:{...(base['properties'] as Schema),type:{const:type},config:portableConfigurationSchema(type)}}))};
  root['title']='PresenterHQ portable presentation 1.0.0';
  root['$comment']='Additional runtime checks: 2,000,000 UTF-8 bytes; 1,000 total blocks; unique keys and valid references; manifest kinds match media locations; safe URLs; calculator allowlisted grammar (500 characters, 100 nodes, depth 20), earlier-output dependencies, default/scenario bounds; no imported ownership, credentials, private storage paths or signed URLs.';
  return root;
}
export function phase3RegistryContract(){return {contentSchemaVersion:1,portableFormatVersion:'1.0.0',blocks:blockTypes.map(type=>({type,name:blockRegistry[type].name,schemaVersion:1,defaultConfig:blockRegistry[type].defaults,portableConfigurationSchema:portableConfigurationSchema(type),editor:true,renderer:true,databaseValidation:true}))};}