import {createFileRoute} from '@tanstack/react-router';
import {FolderOpen,LockKeyhole} from 'lucide-react';
import {useFoundation} from '@/components/app/foundation-context';
import {CreateDialog} from '@/components/app/create-dialog';
import {pageHead} from '@/lib/presenterhq/seo';
export const Route=createFileRoute('/_authenticated/app/workspaces')({head:()=>pageHead('Workspaces','Manage your authorized private client workspaces.','/app/workspaces',true),component:Workspaces});
function Workspaces(){const {data,organizationId}=useFoundation();const spaces=data.workspaces.filter(w=>w.organization_id===organizationId);return <><div className="app-title"><div><h1>Workspaces</h1><p className="mt-2 text-sm text-muted-foreground">A private home for every client and project.</p></div><CreateDialog kind="workspace"/></div>{spaces.length===0?<div className="empty-state"><FolderOpen size={35}/><h2>Make space for your next project.</h2><p>Your organization has no authorized workspaces yet.</p><CreateDialog kind="workspace"/></div>:<div className="record-list">{spaces.map(w=><article key={w.id} className="record"><div><h3>{w.name}</h3><p>{w.description||'Private client workspace'}</p></div><span className="flex gap-2 items-center text-xs text-muted-foreground"><LockKeyhole size={14}/>Private</span></article>)}</div>}</>;}
