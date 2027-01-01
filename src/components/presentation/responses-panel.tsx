import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getResponses,manageFeedback,assignApprover,getApprovers,revokeApprover } from '@/lib/presenterhq/interactions.functions';
import { blockRegistry } from '@/lib/presenterhq/block-registry';
import { blockShortLabel, findDraftBlock, isBlockComment, responseSummaryExport } from '@/lib/presenterhq/block-comments';
import type { Chapter } from '@/lib/presenterhq/studio-schema';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export const responsesQueryKey=(id:string,revision='')=>['presentation-responses',id,revision] as const;
/** `focus` opens the feedback list filtered to one block's comments; `at` changes on every request. */
export type ResponsesFocus={blockId:string;at:number};
type Filter='all'|'open'|'resolved'|'block';

export function ResponsesPanel({id,chapters=[],revisions=[],focus=null,onGoToBlock}:{id:string;chapters?:Chapter[];revisions?:{id:string;revision_number:number}[];focus?:ResponsesFocus|null;onGoToBlock?:(chapterId:string,blockId:string)=>void}){
  const readFn=useServerFn(getResponses),manageFn=useServerFn(manageFeedback),assignFn=useServerFn(assignApprover),approversFn=useServerFn(getApprovers),revokeFn=useServerFn(revokeApprover);
  const client=useQueryClient();
  const [revision,setRevision]=useState('');
  const permissions=useQuery({queryKey:['presentation-approvers',id],queryFn:()=>approversFn({data:id})});
  const query=useQuery({queryKey:responsesQueryKey(id,revision),queryFn:()=>readFn({data:{id,...(revision?{revisionId:revision}:{})}})});
  const [filter,setFilter]=useState<Filter>(focus?'block':'all'),[chapter,setChapter]=useState('all'),[blockFilter,setBlockFilter]=useState(focus?.blockId??''),[reply,setReply]=useState<Record<string,string>>({}),[approver,setApprover]=useState('');
  const feedbackHeading=useRef<HTMLHeadingElement>(null);
  const d=query.data;
  const focusAt=focus?.at,focusBlock=focus?.blockId,ready=!!d&&!!permissions.data;
  useEffect(()=>{if(!focusAt||!focusBlock)return;setFilter('block');setBlockFilter(focusBlock);setChapter('all');setRevision('');},[focusAt,focusBlock]);
  // Re-run once the sections above have loaded, so the list stays in view after they grow.
  useEffect(()=>{if(focusAt)feedbackHeading.current?.scrollIntoView({block:'start'});},[focusAt,ready]);
  // Every revision view and the Studio canvas badges read the same responses, so refresh them together.
  const refresh=()=>client.invalidateQueries({queryKey:['presentation-responses',id]});
  function download(){if(!d)return;const url=URL.createObjectURL(new Blob([JSON.stringify(responseSummaryExport(d),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='private-response-summary.json';a.click();URL.revokeObjectURL(url);}
  const reviewer=(userId:string)=>permissions.data?.viewers.find(v=>v.id===userId)?.label??'Organization member or former viewer';
  const focused=blockFilter?findDraftBlock(chapters,blockFilter):null;
  const shown=d?.feedback.filter(f=>(filter==='all'||(filter==='block'?isBlockComment(f)&&(!blockFilter||f.block_id===blockFilter):f.status===filter))&&(chapter==='all'||(f.chapter_id??'presentation')===chapter))??[];
  return <section>
    <label className="field">Published revision<select value={revision} onChange={e=>setRevision(e.target.value)}><option value="">All revisions</option>{revisions.map(r=><option value={r.id} key={r.id}>Revision {r.revision_number}</option>)}</select></label>
    <Button variant="outline" size="sm" onClick={()=>void query.refetch()}>Refresh responses</Button>
    <h3>Insights</h3>
    {d&&<><dl className="import-validation"><div><dt>Viewing sessions</dt><dd>{d.insights.sessions}</dd></div><div><dt>Authenticated viewers</dt><dd>{d.insights.viewers}</dd></div><div><dt>Completed presentations</dt><dd>{d.insights.completions}</dd></div><div><dt>Reviewed chapter time</dt><dd>{Math.round(d.insights.engagedMs/1000)} seconds</dd></div></dl>{d.insights.sampleLimited&&<p>Showing the latest 5,000 events.</p>}<ul>{Object.entries(d.insights.events).map(([k,v])=><li key={k}>{k.replaceAll('_',' ')}: {v}</li>)}</ul></>}
    <h4>Chapter engagement</h4>
    {d?.insights.chapters.map(c=><p key={c.id}>{chapters.find(x=>x.id===c.id)?.title??c.id}: {c.opens} opens · {c.completions} completions · {Math.round(c.engagedMs/1000)} reviewed seconds</p>)}
    <h3>Initiative decisions</h3>
    {d?.decisions.length===0&&<p>No decisions yet.</p>}
    {d?.decisions.map(x=><div className="revision-row" key={x.id}><strong>{x.initiative_key}</strong><span>{x.decision.replaceAll('_',' ')}{x.is_formal_approval?' · formal approval':''}</span><small>{new Date(x.created_at).toLocaleString()}</small></div>)}
    <h3>Formal approvers</h3>
    <label className="field">Authorized viewer<select value={approver} onChange={e=>setApprover(e.target.value)}><option value="">Choose an authorized viewer</option>{permissions.data?.viewers.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
    <Button variant="outline" disabled={!approver} onClick={async()=>{try{await assignFn({data:{id,userId:approver}});await permissions.refetch();toast.success('Approval permission assigned.');}catch(e){toast.error(e instanceof Error?e.message:'Permission unavailable.');}}}>Assign approval permission</Button>
    {permissions.data?.assigned.map(userId=><div className="revision-row" key={userId}><span>{permissions.data?.viewers.find(v=>v.id===userId)?.label??"Previously authorized viewer"}</span><Button variant="outline" size="sm" onClick={async()=>{try{await revokeFn({data:{id,userId}});await permissions.refetch();toast.success("Approval permission revoked.");}catch{toast.error("Unable to revoke permission.");}}}>Revoke approval permission</Button></div>)}
    <h3 ref={feedbackHeading} className="responses-feedback-heading">Viewer feedback</h3>
    <div className="flex gap-2">
      <label className="field">Show<select value={filter} onChange={e=>{setFilter(e.target.value as Filter);setBlockFilter('');}}><option value="all">All</option><option value="open">Open</option><option value="resolved">Resolved</option><option value="block">Block comments</option></select></label>
      <label className="field">Chapter<select value={chapter} onChange={e=>setChapter(e.target.value)}><option value="all">All chapters</option>{[...new Set(d?.feedback.map(f=>f.chapter_id)??[])].map(c=><option key={c??'presentation'} value={c??'presentation'}>{chapters.find(x=>x.id===c)?.title??c??'Presentation'}</option>)}</select></label>
    </div>
    {filter==='block'&&blockFilter&&<p className="block-comment-scope" role="status"><span>Comments on one block: <strong>{focused?blockShortLabel(focused.block,blockRegistry[focused.block.type].name):'Removed block'}</strong></span><Button variant="ghost" size="sm" onClick={()=>setBlockFilter('')}>Show all block comments</Button></p>}
    {d?.feedback.length===0&&<p>No feedback yet.</p>}
    {!!d?.feedback.length&&shown.length===0&&<p>{filter==='block'?'No block comments match.':'No feedback matches.'}</p>}
    {shown.map(f=>{
      const target=isBlockComment(f)?findDraftBlock(chapters,f.block_id):null;
      return <article key={f.id} className="feedback-submission" data-feedback-kind={f.kind}>
        {isBlockComment(f)?<>
          <p className="block-comment-context"><strong>{chapters.find(x=>x.id===f.chapter_id)?.title??target?.chapter.title??'Removed chapter'}</strong><span>{target?blockShortLabel(target.block,blockRegistry[target.block.type].name):'Removed block'}</span></p>
          <small>{reviewer(f.user_id)} · {new Date(f.created_at).toLocaleString()} · {f.status==='open'?'Open':'Resolved'}</small>
          <p className="block-comment-body">{f.body}</p>
        </>:<><p>{f.body}</p><small>{f.kind} · {f.status} · {new Date(f.created_at).toLocaleString()}</small></>}
        {f.feedback_replies.map((r,i)=><p key={i}>Reply: {r.body}</p>)}
        {isBlockComment(f)&&(target?onGoToBlock&&<Button variant="outline" size="sm" onClick={()=>onGoToBlock(target.chapter.id,target.block.id)}>Go to block</Button>:<p className="block-comment-removed">This block was removed from the draft</p>)}
        <label className="field">Reply<textarea maxLength={5000} value={reply[f.id]??''} onChange={e=>setReply(x=>({...x,[f.id]:e.target.value}))}/></label>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={!reply[f.id]?.trim()} onClick={async()=>{try{await manageFn({data:{id:f.id,status:f.status as 'open'|'resolved',reply:reply[f.id]??''}});setReply(x=>({...x,[f.id]:''}));await refresh();}catch{toast.error('Reply could not be saved.');}}}>Send reply</Button>
          <Button variant="outline" size="sm" onClick={async()=>{try{await manageFn({data:{id:f.id,status:f.status==='open'?'resolved':'open'}});await refresh();}catch{toast.error('Status could not be changed.');}}}>{f.status==='open'?'Resolve':'Reopen'}</Button>
        </div>
      </article>;})}
    <Button variant="outline" onClick={download}>Export private response summary</Button>
  </section>;
}
