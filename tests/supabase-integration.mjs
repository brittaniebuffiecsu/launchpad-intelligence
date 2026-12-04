import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const url = process.env.API_URL;
const key = process.env.ANON_KEY;
if (!url || !key || !/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error('Only a local Supabase test instance is allowed');
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const a = client(), b = client();
const password = 'local-only-test-password-123';
for (const [instance, email] of [[a, 'founder-a@example.test'], [b, 'founder-b@example.test']]) {
  const signup = await instance.auth.signUp({ email, password });
  assert.ifError(signup.error);
  await instance.auth.signOut();
  const login = await instance.auth.signInWithPassword({ email, password });
  assert.ifError(login.error);
  assert.ok(login.data.session, 'sign-in must return a session');
}
const created = await a.from('customer_projects').insert({ title: 'Local draft', idea: { name: 'Idea' }, profile: { interests: 'local' }, outputs: { full_plan: { tagline: 'Save me' } } }).select().single();
assert.ifError(created.error);
const id = created.data.id;
const loaded = await a.from('customer_projects').select('*').eq('id', id).single();
assert.ifError(loaded.error);
assert.equal(loaded.data.outputs.full_plan.tagline, 'Save me');
const hidden = await b.from('customer_projects').select('*').eq('id', id);
assert.ifError(hidden.error);
assert.equal(hidden.data.length, 0, 'another customer cannot read the project');
const denied = await b.from('customer_projects').update({title:'other'}).eq('id', id).select();
assert.ifError(denied.error);
assert.equal(denied.data.length, 0, 'another customer cannot change the project');
const update = await a.from('customer_projects').update({title:'Updated'}).eq('id',id).eq('updated_at',created.data.updated_at).select().single();
assert.ifError(update.error);
const stale = await a.from('customer_projects').update({title:'Old'}).eq('id',id).eq('updated_at',created.data.updated_at).select();
assert.ifError(stale.error);
assert.equal(stale.data.length, 0, 'a stale version cannot overwrite the newer save');
const removed = await a.from('customer_projects').delete().eq('id',id).select();
assert.ifError(removed.error);
assert.equal(removed.data.length, 1);
console.log('Local Supabase signup, sign-in, save, reopen, ownership, conflict, and deletion checks passed.');
