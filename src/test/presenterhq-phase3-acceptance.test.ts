import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import type { Database, Json } from '@/integrations/supabase/types';
import { exportPortable, preparePortable } from '@/lib/presenterhq/portable';
import { blockTypes, cloneChapter, newChapter, type PresentationDocument } from '@/lib/presenterhq/studio-schema';
import { createBlock } from '@/lib/presenterhq/block-registry';
import { chapterReadiness, visuallyFinal } from '@/lib/presenterhq/readiness';

const url = process.env['SUPABASE_URL'], key = process.env['SUPABASE_PUBLISHABLE_KEY'], secret = process.env['SUPABASE_SERVICE_ROLE_KEY'];
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Json;
function client(credential: string) {
  if (!url) throw new Error('Missing backend');
  return createClient<Database>(url, credential, { auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() }, global: { fetch: (input, init) => { const headers = new Headers(init?.headers); if (credential.startsWith('sb_') && headers.get('Authorization') === `Bearer ${credential}`) headers.delete('Authorization'); headers.set('apikey', credential); return fetch(input, { ...init, headers }); } } });
}
describe('Phase 3 optional production acceptance', () => {
  it('imports sixteen fictional chapters with multiple interactive tools and optional missing media', () => {
    const result = preparePortable(readFileSync('src/test/fixtures/northstar-16-chapters.json', 'utf8'));
    expect(result.document.chapters.length).toBe(16);
    expect(result.report.blocks).toBe(104);
    expect(result.report.calculators).toBe(4);
    expect(result.report.diagrams).toBe(24);
    expect(result.report.scripts).toBe(16);
    expect(result.media.every(media => !media.required)).toBe(true);
    expect(result.usages.length).toBe(18);
    expect(result.document.chapters.every(chapter => !chapter.narration.audioAssetId)).toBe(true);
  });
  it('finalizes content and interactions without requiring narration', () => {
    const chapter = newChapter('Final content without audio');
    chapter.blocks = ['calculator', 'diagram', 'roadmap', 'tabs', 'initiative_selector', 'feedback'].map(type => createBlock(type as typeof blockTypes[number]));
    chapter.signoff = { content: true, visuals: true, interactive: true };
    chapter.narration.script = 'Record this fictional script after visual finalization.';
    expect(visuallyFinal(chapterReadiness(chapter))).toBe(true);
    expect(chapterReadiness(chapter).find(item => item.area === 'narration')?.status).toBe('in_progress');
    expect(chapter.narration.audioAssetId).toBeUndefined();
  });
});
describe.skipIf(!url || !key || !secret)('Phase 3 live multi-user acceptance', () => {
  let admin: SupabaseClient<Database>, owner: SupabaseClient<Database>, viewer: SupabaseClient<Database>, outsider: SupabaseClient<Database>;
  const users: string[] = [], paths: string[] = [];
  let org = '', workspaceId = '', ownerId = '', pid = '', rid = '', viewerId = '', initiativeId = '', feedbackId = '', chapterId = '', feedbackRow = '';
  let doc: PresentationDocument;
  beforeAll(async () => {
    if (!key || !secret) throw new Error('Missing credentials');
    admin = client(secret); owner = client(key); viewer = client(key); outsider = client(key);
    const password = crypto.randomUUID() + 'A!9';
    let viewerEmail = '';
    for (const [db, role] of [[owner, 'owner'], [viewer, 'viewer'], [outsider, 'outsider']] as const) {
      const email = `acceptance-${role}-${crypto.randomUUID()}@example.com`;
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (!created.data.user || created.error) throw new Error('Test account unavailable');
      users.push(created.data.user.id);
      if (role === 'owner') ownerId = created.data.user.id;
      if (role === 'viewer') { viewerId = created.data.user.id; viewerEmail = email; }
      if ((await db.auth.signInWithPassword({ email, password })).error) throw new Error('Sign-in failed');
    }
    const organization = await owner.rpc('create_organization', { org_name: 'Fictional acceptance organization' });
    if (!organization.data) throw new Error(organization.error?.message); org = organization.data;
    const workspace = await owner.from('workspaces').insert({ organization_id: org, name: 'Acceptance' }).select('id').single();
    if (!workspace.data) throw new Error(workspace.error?.message);
    workspaceId = workspace.data.id;
    const presentation = await owner.from('presentations').insert({ organization_id: org, workspace_id: workspace.data.id, owner_id: ownerId, title: 'Acceptance' }).select('id').single();
    if (!presentation.data) throw new Error(presentation.error?.message); pid = presentation.data.id;
    const chapter = newChapter('Audience acceptance');
    const initiative = createBlock('initiative_selector'); initiative.config['allowApprovals'] = true;
    const feedback = createBlock('feedback');
    chapter.blocks = [initiative, feedback, createBlock('calculator'), createBlock('diagram'), createBlock('roadmap'), createBlock('tabs')];
    chapterId = chapter.id; initiativeId = initiative.id; feedbackId = feedback.id;
    doc = { title: 'Audience acceptance', subtitle: '', description: '', branding: {}, chapters: [chapter] };
    const save = await owner.rpc('save_presentation_draft', { target: pid, expected_version: 0, document: json(doc) });
    if (save.data == null) throw new Error(save.error?.message);
    const published = await owner.rpc('publish_presentation', { target: pid, expected_version: save.data, visibility_setting: 'private' });
    if (!published.data) throw new Error(published.error?.message); rid = published.data;
    // The membership is an explicit accepted viewer fixture, not an organization role.
    const membership = await admin.from('presentation_memberships').insert({ organization_id: org, presentation_id: pid, user_id: viewerId, invited_email: viewerEmail, token_hash: crypto.randomUUID(), expires_at: new Date(Date.now() + 86400000).toISOString(), accepted_at: new Date().toISOString() });
    if (membership.error) throw new Error(membership.error.message);
  }, 90000);
  afterAll(async () => { if (!admin) return; if (org) await admin.from('organizations').delete().eq('id', org); if (paths.length) await admin.storage.from('presenterhq-media').remove(paths); for (const user of users) await admin.auth.admin.deleteUser(user); }, 30000);
  const decision = (choice: string) => ({ target: pid, revision: rid, block: initiativeId, initiative: 'initiative-1', choice });
  it('persists viewer preference and subsequent change without editing the revision', async () => {
    expect((await viewer.rpc('submit_initiative_decision', decision('prioritize'))).error).toBeNull();
    expect((await viewer.rpc('submit_initiative_decision', decision('defer'))).error).toBeNull();
    const rows = await viewer.from('initiative_decisions').select('decision,is_formal_approval').eq('presentation_id', pid).order('created_at');
    expect(rows.data).toEqual([{ decision: 'prioritize', is_formal_approval: false }, { decision: 'defer', is_formal_approval: false }]);
    expect((await outsider.from('initiative_decisions').select('id').eq('presentation_id', pid)).data).toEqual([]);
  });
  it('requires a separate formal approver assignment and respects revocation', async () => {
    expect((await viewer.rpc('submit_initiative_decision', decision('approved'))).error?.message).toContain('Formal approval permission');
    expect((await viewer.rpc('assign_presentation_approver', { target: pid, approver: viewerId })).error).not.toBeNull();
    expect((await owner.rpc('assign_presentation_approver', { target: pid, approver: viewerId })).error).toBeNull();
    expect((await viewer.rpc('submit_initiative_decision', decision('approved'))).error).toBeNull();
    expect((await viewer.from('initiative_decisions').select('is_formal_approval').eq('presentation_id', pid).eq('decision', 'approved')).data).toEqual([{ is_formal_approval: true }]);
    expect((await owner.rpc('revoke_presentation_approver', { target: pid, approver: viewerId })).error).toBeNull();
    expect((await viewer.rpc('submit_initiative_decision', decision('approved'))).error).not.toBeNull();
  });
  it('round-trips viewer feedback, creator reply, resolution and reopening', async () => {
    const submitted = await viewer.rpc('submit_scoped_feedback', { target: pid, revision: rid, block: feedbackId, feedback_kind: 'clarification', message: 'Please clarify the fictional schedule.' });
    expect(submitted.error).toBeNull(); feedbackRow = submitted.data ?? '';
    expect((await viewer.rpc('manage_presentation_feedback', { feedback: feedbackRow, new_status: 'resolved', reply: 'Forged reply' })).error).not.toBeNull();
    expect((await owner.rpc('manage_presentation_feedback', { feedback: feedbackRow, new_status: 'resolved', reply: 'The fictional pilot lasts three months.' })).error).toBeNull();
    const read = await viewer.from('presentation_feedback').select('body,status,feedback_replies(body)').eq('id', feedbackRow).single();
    expect(read.data).toEqual({ body: 'Please clarify the fictional schedule.', status: 'resolved', feedback_replies: [{ body: 'The fictional pilot lasts three months.' }] });
    expect((await outsider.from('feedback_replies').select('id').eq('feedback_id', feedbackRow)).data).toEqual([]);
    expect((await owner.rpc('manage_presentation_feedback', { feedback: feedbackRow, new_status: 'open' })).error).toBeNull();
    expect((await viewer.from('presentation_feedback').select('status').eq('id', feedbackRow).single()).data?.status).toBe('open');
  });
  it('validates all six new block defaults equally at runtime and database boundaries', async () => {
    for (const type of ['calculator', 'diagram', 'initiative_selector', 'roadmap', 'tabs', 'feedback'] as const) {
      const config = createBlock(type).config;
      expect((await owner.rpc('validate_interactive_block', { kind: type, cfg: json(config) })).error, type).toBeNull();
      expect((await owner.rpc('validate_interactive_block', { kind: type, cfg: json({ ...config, unauthorizedProperty: true }) })).error, type).not.toBeNull();
    }
  });
  it('enforces authenticated session ownership, actual block types and completion ordering', async () => {
    const session = crypto.randomUUID();
    const event = (name: string, extra = {}) => ({ event_id: crypto.randomUUID(), target: pid, revision: rid, session, name, ...extra });
    expect((await viewer.rpc('record_engagement_event', event('chapter_opened', { chapter: chapterId }))).error).not.toBeNull();
    const open = event('presentation_opened');
    expect((await viewer.rpc('record_engagement_event', open)).error).toBeNull();
    expect((await viewer.rpc('record_engagement_event', open)).error).toBeNull();
    expect((await owner.rpc('record_engagement_event', event('chapter_opened', { chapter: chapterId }))).error).not.toBeNull();
    expect((await viewer.rpc('record_engagement_event', event('chapter_opened', { chapter: chapterId }))).error).toBeNull();
    expect((await viewer.rpc('record_engagement_event', event('calculator_interacted', { block: initiativeId }))).error).not.toBeNull();
    expect((await viewer.rpc('record_engagement_event', event('narration_started', { chapter: chapterId }))).error).not.toBeNull();
    expect((await viewer.rpc('record_engagement_event', event('presentation_completed'))).error).not.toBeNull();
    expect((await viewer.rpc('record_engagement_event', event('chapter_completed', { chapter: chapterId, engaged: 10000 }))).error).not.toBeNull();
    await new Promise(resolve => setTimeout(resolve, 10500));
    expect((await viewer.rpc('record_engagement_event', event('chapter_completed', { chapter: chapterId, engaged: 10000 }))).error).toBeNull();
    expect((await viewer.rpc('record_engagement_event', event('chapter_completed', { chapter: chapterId, engaged: 10000 }))).error).toBeNull();
    expect((await viewer.rpc('record_engagement_event', event('presentation_completed'))).error).toBeNull();
    const rows = await owner.from('engagement_events').select('event_name,engaged_ms').eq('session_id', session).order('created_at');
    expect(rows.data?.map(row => row.event_name)).toEqual(['presentation_opened', 'chapter_opened', 'chapter_completed', 'presentation_completed']);
    expect(rows.data?.find(row => row.event_name === 'chapter_completed')?.engaged_ms).toBe(10000);
    expect((await viewer.from('engagement_events').select('id').eq('session_id', session)).data).toEqual([]);
  }, 30000);
  it('keeps the published revision unchanged after subsequent draft edits', async () => {
    const draft = (await owner.rpc('read_presentation_draft', { target: pid })).data as { version: number };
    doc.title = 'Later private draft'; doc.chapters[0]?.blocks.pop();
    expect((await owner.rpc('save_presentation_draft', { target: pid, expected_version: draft.version, document: json(doc) })).error).toBeNull();
    const published = (await viewer.rpc('read_published_presentation', { target: pid })).data as { document: PresentationDocument };
    expect(published.document.title).toBe('Audience acceptance');
    expect(published.document.chapters[0]?.blocks.length).toBe(6);
  });
  it('imports and publishes sixteen chapters with scripts and unresolved optional media', async () => {
    const prepared = preparePortable(readFileSync('src/test/fixtures/northstar-16-chapters.json', 'utf8'));
    const imported = await owner.rpc('import_portable_presentation', { destination: workspaceId, document: json(prepared.document), metadata: json({ media: prepared.media, usages: prepared.usages, notes: prepared.notes }), report: json(prepared.report) });
    expect(imported.error).toBeNull();
    if (!imported.data) throw new Error('Import missing');
    const draft = (await owner.rpc('read_presentation_draft', { target: imported.data })).data as { version: number; document: PresentationDocument };
    expect(draft.document.chapters.length).toBe(16);
    expect((await owner.rpc('publish_presentation', { target: imported.data, expected_version: draft.version, visibility_setting: 'private' })).error).toBeNull();
    const published = (await owner.rpc('read_published_presentation', { target: imported.data })).data as { document: PresentationDocument };
    expect(published.document.chapters.length).toBe(16);
    expect(published.document.chapters.flatMap(chapter => chapter.blocks).length).toBe(96);
    expect(published.document.chapters.every(chapter => !chapter.narration.script && !chapter.narration.audioAssetId)).toBe(true);
    expect(draft.document.chapters.flatMap(chapter => chapter.blocks).length).toBe(104);
  });
  it.each(['coverAssetId', 'branding.logoAssetId', 'backgroundAssetId', 'thumbnailAssetId', 'tabs'])('requires unresolved visible %s placeholders before publication', async slot => {
    const chapter = newChapter('Required decorative asset'); chapter.blocks = [createBlock('heading')];
    if (slot === 'tabs') chapter.blocks.push(createBlock('tabs'));
    const portable = exportPortable({ title: 'Required media test', subtitle: '', description: '', branding: {}, chapters: [chapter] });
    portable.media = [{ key: 'required-image', kind: 'image', description: 'Required image', altText: '', imagePrompt: '', videoPrompt: '', fileName: '', required: true }];
    const c = portable.presentation.chapters[0]; if (!c) throw new Error('Missing chapter');
    if (slot === 'coverAssetId') portable.presentation.coverAssetId = { $media: 'required-image' };
    else if (slot === 'branding.logoAssetId') portable.presentation.branding.logoAssetId = { $media: 'required-image' };
    else if (slot === 'backgroundAssetId') c.backgroundAssetId = { $media: 'required-image' };
    else if (slot === 'thumbnailAssetId') c.thumbnailAssetId = { $media: 'required-image' };
    else { const tabs = c.blocks.find(block => block.type === 'tabs')?.config['tabs'] as Record<string, unknown>[]; const tab = tabs[0]; if (!tab) throw new Error('Missing tab'); tab['assetId'] = { $media: 'required-image' }; }
    const p = preparePortable(JSON.stringify(portable));
    const imported = await owner.rpc('import_portable_presentation', { destination: workspaceId, document: json(p.document), metadata: json({ media: p.media, usages: p.usages, notes: [] }), report: json(p.report) });
    expect(imported.error).toBeNull(); if (!imported.data) throw new Error('Missing import');
    const draft = (await owner.rpc('read_presentation_draft', { target: imported.data })).data as { version: number };
    expect((await owner.rpc('publish_presentation', { target: imported.data, expected_version: draft.version, visibility_setting: 'private' })).error?.message).toContain('Required media');
    expect((await owner.rpc('set_production_media_required', { target: imported.data, media_key: 'required-image', is_required: false })).error).toBeNull();
    expect((await owner.rpc('publish_presentation', { target: imported.data, expected_version: draft.version, visibility_setting: 'private' })).error).toBeNull();
  });
  it('copies placeholder mappings, replaces all locations and retains earlier pinned media', async () => {
    const assets: string[] = [];
    for (let index = 0; index < 2; index++) {
      const path = `${org}/${crypto.randomUUID()}/replacement-${index}.png`; paths.push(path);
      const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), char => char.charCodeAt(0));
      expect((await owner.storage.from('presenterhq-media').upload(path, png, { contentType: 'image/png' })).error).toBeNull();
      const asset = await owner.from('media_assets').insert({ organization_id: org, uploaded_by: ownerId, filename: `replacement-${index}.png`, storage_path: path, mime_type: 'image/png', file_size: png.length, asset_type: 'image' }).select('id').single();
      if (!asset.data) throw new Error(asset.error?.message); assets.push(asset.data.id);
    }
    const first = assets[0], second = assets[1]; if (!first || !second) throw new Error('Missing assets');
    const chapter = newChapter('Mapped assets'); const image = createBlock('image'); image.config['alt'] = 'Fictional test image'; chapter.blocks = [image];
    const portable = exportPortable({ title: 'Mapped assets', subtitle: '', description: '', branding: {}, chapters: [chapter] });
    portable.media = [{ key: 'mapped-image', kind: 'image', description: 'Image', altText: '', imagePrompt: '', videoPrompt: '', fileName: '', required: false }];
    const pc = portable.presentation.chapters[0], pb = pc?.blocks[0]; if (!pc || !pb) throw new Error('Missing block'); pb.config['assetId'] = { $media: 'mapped-image' };
    const p = preparePortable(JSON.stringify(portable));
    const imported = await owner.rpc('import_portable_presentation', { destination: workspaceId, document: json(p.document), metadata: json({ media: p.media, usages: p.usages, notes: [] }), report: json(p.report) });
    if (!imported.data) throw new Error(imported.error?.message); const target = imported.data;
    let draft = (await owner.rpc('read_presentation_draft', { target })).data as { version: number; document: PresentationDocument };
    const original = draft.document.chapters[0]; if (!original) throw new Error('Missing chapter'); const copy = cloneChapter(original);
    draft.document.chapters.push(copy);
    const sourceBlock = original.blocks[0], copyBlock = copy.blocks[0]; if (!sourceBlock || !copyBlock) throw new Error('Missing copied block');
    expect((await owner.rpc('save_draft_with_copies', { target, expected_version: draft.version, document: json(draft.document), copies: [{ from: original.id, to: copy.id }, { from: sourceBlock.id, to: copyBlock.id }] })).error).toBeNull();
    draft = (await owner.rpc('read_presentation_draft', { target })).data as typeof draft;
    expect((await owner.rpc('assign_production_asset', { target, expected_version: draft.version, media_key: 'mapped-image', asset: first })).error).toBeNull();
    draft = (await owner.rpc('read_presentation_draft', { target })).data as typeof draft;
    expect(draft.document.chapters.map(c => c.blocks[0]?.config['assetId'])).toEqual([first, first]);
    const publish = await owner.rpc('publish_presentation', { target, expected_version: draft.version, visibility_setting: 'private' }); expect(publish.error).toBeNull();
    expect((await owner.rpc('assign_production_asset', { target, expected_version: draft.version, media_key: 'mapped-image', asset: second })).error).toBeNull();
    draft = (await owner.rpc('read_presentation_draft', { target })).data as typeof draft;
    expect(draft.document.chapters.map(c => c.blocks[0]?.config['assetId'])).toEqual([second, second]);
    const published = (await owner.rpc('read_published_presentation', { target })).data as { document: PresentationDocument };
    expect(published.document.chapters.map(c => c.blocks[0]?.config['assetId'])).toEqual([first, first]);
    expect((await outsider.rpc('assign_production_asset', { target, expected_version: draft.version, media_key: 'mapped-image', asset: second })).error).not.toBeNull();
    draft.document.chapters.reverse(); draft.document.chapters.pop();
    expect((await owner.rpc('save_draft_with_copies', { target, expected_version: draft.version, document: json(draft.document), copies: [] })).error).toBeNull();
    const metadata = (await owner.rpc('read_production_metadata', { target })).data as { usages: unknown[] };
    expect(metadata.usages.length).toBe(1);
    expect((await owner.rpc('authorized_presentation_asset', { target, asset: first })).data).toBe(paths[0]);
  });
  it('revokes new viewer mutations and private publication access', async () => {
    expect((await admin.from('presentation_memberships').update({ revoked_at: new Date().toISOString() }).eq('presentation_id', pid).eq('user_id', viewerId)).error).toBeNull();
    expect((await viewer.rpc('submit_initiative_decision', decision('prioritize'))).error).not.toBeNull();
    expect((await viewer.rpc('submit_scoped_feedback', { target: pid, revision: rid, feedback_kind: 'general', message: 'Revoked request' })).error).not.toBeNull();
    expect((await viewer.rpc('read_published_presentation', { target: pid })).error).not.toBeNull();
  });
});