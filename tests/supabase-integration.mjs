import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
for (let n = 0; n < 10; n++) {
  const result = await a.rpc('consume_ai_request');
  assert.ifError(result.error); assert.equal(result.data, true);
}
const overLimit = await a.rpc('consume_ai_request');
assert.ifError(overLimit.error); assert.equal(overLimit.data, false);
const independent = await b.rpc('consume_ai_request');
assert.ifError(independent.error); assert.equal(independent.data, true, 'another account retains its own allowance');
const concurrentClient = client();
const concurrentSignup = await concurrentClient.auth.signUp({ email: 'concurrent@example.test', password });
assert.ifError(concurrentSignup.error);
const userId = concurrentSignup.data.user?.id;
assert.match(userId ?? '', /^[0-9a-f-]{36}$/i);
const concurrent = await Promise.all(Array.from({length: 20}, () => concurrentClient.rpc('consume_ai_request')));
for (const result of concurrent) assert.ifError(result.error);
assert.equal(concurrent.filter(result => result.data === true).length, 10, 'concurrent requests cannot exceed the allowance');
assert.equal(concurrent.filter(result => result.data === false).length, 10);
const db = process.env.DB_URL;
if (!db || !/^postgres(?:ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):/.test(db)) throw new Error('Only a local test database is allowed');
// Move only this synthetic test account's window back. This does not run on production.
execFileSync('psql', [db, '-v', 'ON_ERROR_STOP=1', '-c', `UPDATE public.ai_request_windows SET window_started_at = clock_timestamp() - interval '2 hours' WHERE user_id = '${userId}'::uuid`], {stdio:'ignore'});
const afterExpiry = await concurrentClient.rpc('consume_ai_request');
assert.ifError(afterExpiry.error); assert.equal(afterExpiry.data, true, 'the allowance renews after expiry');
const direct = await a.from('ai_request_windows').select('*');
assert.ok(direct.error, 'customers cannot directly access or reset the counter');
const anonymous = await client().rpc('consume_ai_request');
assert.ok(anonymous.error, 'anonymous callers cannot consume an allowance');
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
console.log('Local Supabase signup, sign-in, save, reopen, ownership, conflict, deletion, and AI request allowance checks passed.');
