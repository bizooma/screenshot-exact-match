import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/integrations/supabase/types';
import { newChapter } from '@/lib/presenterhq/studio-schema';
import { exportPortable, preparePortable } from '@/lib/presenterhq/portable';
const url = process.env['SUPABASE_URL'], key = process.env['SUPABASE_PUBLISHABLE_KEY'], secret = process.env['SUPABASE_SERVICE_ROLE_KEY'];
function client(k: string) { if (!url) throw new Error('No backend'); return createClient<Database>(url, k, { auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() }, global: { fetch: (i, init) => { const h = new Headers(init?.headers); if (k.startsWith('sb_') && h.get('Authorization') === `Bearer ${k}`) h.delete('Authorization'); h.set('apikey', k); return fetch(i, { ...init, headers: h }); } } }); }
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Json;
const FILE = 'demo-ch01-narration.mp3';
describe.skipIf(!url || !key || !secret)('filename matching and batch assignment access', () => {
  let admin: SupabaseClient<Database>, a: SupabaseClient<Database>, b: SupabaseClient<Database>; let orgA = '', orgB = '', pid = '', assetA = '', assetB = '', userA = ''; const users: string[] = [], orgs: string[] = [];
  beforeAll(async () => {
    if (!secret || !key) throw new Error('Missing credentials'); admin = client(secret); a = client(key); b = client(key);
    for (const [db, label] of [[a, 'a'], [b, 'b']] as const) {
      const email = `match-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID() + 'A!9';
      const u = await admin.auth.admin.createUser({ email, password, email_confirm: true }); if (!u.data.user) throw new Error('user'); users.push(u.data.user.id); if (label === 'a') userA = u.data.user.id;
      await db.auth.signInWithPassword({ email, password });
      const o = await db.rpc('create_organization', { org_name: `Match ${label}` }); if (!o.data) throw new Error('org'); orgs.push(o.data); if (label === 'a') orgA = o.data; else orgB = o.data;
      const w = await db.from('workspaces').insert({ organization_id: o.data, name: 'Test' }).select('id').single(); if (!w.data) throw new Error('ws');
      const asset = await db.from('media_assets').insert({ organization_id: o.data, uploaded_by: u.data.user.id, filename: FILE, storage_path: `${o.data}/${crypto.randomUUID()}/${FILE}`, mime_type: 'audio/mpeg', file_size: 10, asset_type: 'audio' }).select('id').single(); if (!asset.data) throw new Error(asset.error?.message);
      if (label === 'a') assetA = asset.data.id; else assetB = asset.data.id;
      if (label === 'a') {
        const portable = exportPortable({ title: 'Fictional match', subtitle: '', description: '', branding: {}, chapters: [newChapter('Opening')] });
        portable.media = [{ key: 'ch01-audio', kind: 'audio', description: 'Narration', altText: '', imagePrompt: '', videoPrompt: '', fileName: FILE, required: false }];
        const ch = portable.presentation.chapters[0]; if (!ch) throw new Error('chapter'); ch.narration.audioAssetId = { $media: 'ch01-audio' };
        const p = preparePortable(JSON.stringify(portable));
        const r = await a.rpc('import_portable_presentation', { destination: w.data.id, document: json(p.document), metadata: json({ media: p.media, usages: p.usages, notes: [] }), report: json(p.report) }); if (!r.data) throw new Error(r.error?.message); pid = r.data;
      }
    }
  }, 60000);
  afterAll(async () => { for (const o of orgs) await admin.from('organizations').delete().eq('id', o); for (const u of users) await admin.auth.admin.deleteUser(u); }, 30000);
  it('finds the exact filename for the owning creator', async () => {
    const r = await a.rpc('match_production_media', { org: orgA, file_names: ['DEMO-ch01-narration.mp3'] });
    expect(r.error).toBeNull(); expect(r.data).toMatchObject([{ presentationId: pid, mediaKey: 'ch01-audio', locations: [{ chapterNumber: 1, chapterTitle: 'Opening', currentAssetId: null }] }]);
  });
  it('returns nothing to another organization', async () => {
    expect((await b.rpc('match_production_media', { org: orgA, file_names: [FILE] })).data).toEqual([]);
    expect((await b.rpc('match_production_media', { org: orgB, file_names: [FILE] })).data).toEqual([]);
  });
  it('rejects assigning another organization\'s media and accepts own media', async () => {
    const draft = (await a.rpc('read_presentation_draft', { target: pid })).data as { version: number };
    expect((await a.rpc('assign_production_asset', { target: pid, expected_version: draft.version, media_key: 'ch01-audio', asset: assetB })).error).not.toBeNull();
    expect((await b.rpc('assign_production_asset', { target: pid, expected_version: draft.version, media_key: 'ch01-audio', asset: assetB })).error).not.toBeNull();
    expect((await a.rpc('assign_production_asset', { target: pid, expected_version: draft.version, media_key: 'ch01-audio', asset: assetA })).error).toBeNull();
    const r = await a.rpc('match_production_media', { org: orgA, file_names: [FILE] });
    expect(r.data).toMatchObject([{ locations: [{ currentAssetId: assetA }] }]); expect(userA).not.toBe('');
  });
});
