import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
const url = process.env.API_URL, key = process.env.ANON_KEY, db = process.env.DB_URL;
if (!url || !key || !/^http:\/\/(127\.0\.0\.1|localhost):/.test(url) || !db || !/^postgres(?:ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):/.test(db)) throw new Error('Only isolated local Supabase is permitted');
const client = createClient(url, key, {auth:{persistSession:false,autoRefreshToken:false}});
const signup = await client.auth.signUp({email:'edge-test@example.test', password:'local-only-edge-password-123'});
assert.ifError(signup.error);
const token = signup.data.session?.access_token;
assert.ok(token, 'isolated signup must produce a session');
for (let n=0; n<10; n++) { const r = await client.rpc('consume_ai_request'); assert.ifError(r.error); assert.equal(r.data, true); }
const cases = [
  ['generate-ideas', { profile:{expertise:'beginner', interests:'services', budget:'100', skills:'planning'}, mode:'generate' }],
  ['build-business', { idea:{name:'Test', description:'Test', problem:'Test', startupCost:'Unknown'}, profile:{expertise:'beginner', interests:'services', budget:'100', skills:'planning'}, action:'full_plan' }],
];
for (const [name, body] of cases) {
  const response = await fetch(`${url}/functions/v1/${name}`, {method:'POST', headers:{apikey:key, Authorization:`Bearer ${token}`, 'content-type':'application/json'}, body:JSON.stringify(body)});
  assert.equal(response.status, 429, `${name} must stop before the AI gateway`);
  assert.match((await response.json()).error, /request limit/i);
}
// Simulate a broken quota service only in this ephemeral local database.
execFileSync('psql', [db, '-v', 'ON_ERROR_STOP=1', '-c', 'REVOKE EXECUTE ON FUNCTION public.consume_ai_request() FROM authenticated'], {stdio:'ignore'});
for (const [name, body] of cases) {
  const response = await fetch(`${url}/functions/v1/${name}`, {method:'POST', headers:{apikey:key, Authorization:`Bearer ${token}`, 'content-type':'application/json'}, body:JSON.stringify(body)});
  assert.equal(response.status, 503, `${name} must fail closed when the allowance is unavailable`);
}
console.log('Both local edge functions enforce the allowance and fail closed.');
