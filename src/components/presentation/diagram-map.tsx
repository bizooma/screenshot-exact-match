import { Button } from '@/components/ui/button';
import type { z } from 'zod';
import type { diagramSchema } from '@/lib/presenterhq/interactive-schema';

type Diagram = z.infer<typeof diagramSchema>;
export function DiagramMap({config:c,selected,onSelect}:{config:Diagram;selected:string|undefined;onSelect:(key:string)=>void}) {
  const radial=['ecosystem','cycle'].includes(c.kind);
  const cols=radial?1:Math.min(3,c.nodes.length),rows=Math.ceil(c.nodes.length/cols);
  const height=radial?Math.max(420,c.nodes.length*32):Math.max(220,rows*100);
  const points=c.nodes.map((n,i)=>{
    const angle=2*Math.PI*i/c.nodes.length-Math.PI/2;
    return {key:n.key,x:radial?50+37*Math.cos(angle):((i%cols)+.5)*100/cols,y:radial?50+38*Math.sin(angle):((Math.floor(i/cols))+.5)*100/rows};
  });
  return <div className={`diagram-map map-${c.kind}`} style={{height}}>
    <svg className="diagram-edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {c.kind==='venn'&&[35,50,65].map(x=><ellipse className="diagram-region" key={x} cx={x} cy={50} rx={29} ry={43}/>)}
      {c.edges.map((edge,i)=>{const a=points.find(p=>p.key===edge.from),b=points.find(p=>p.key===edge.to);return a&&b?<line className="diagram-edge" key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>:null;})}
      {c.kind==='ecosystem'&&points.map(p=><line className="diagram-edge" key={p.key} x1={50} y1={50} x2={p.x} y2={p.y}/>)}
    </svg>
    {radial&&c.centralEntity&&<span className="diagram-central-label">{c.centralEntity}</span>}
    {points.map((p,i)=>{const n=c.nodes[i];if(!n)return null;return <Button className="diagram-map-node" key={n.key} style={{left:`${p.x}%`,top:`${p.y}%`}} variant={selected===n.key?'secondary':'outline'} aria-pressed={selected===n.key} onClick={()=>onSelect(n.key)} onKeyDown={e=>{if(!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key))return;e.preventDefault();const next=(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)+points.length)%points.length;const target=c.nodes[next];if(target){onSelect(target.key);const buttons=e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('.diagram-map-node');buttons?.[next]?.focus();}}}>{n.label}</Button>;})}
  </div>;
}