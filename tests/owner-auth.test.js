import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet as begin } from '../functions/api/auth.js';
import { onRequestGet as callback } from '../functions/api/callback.js';

test('OAuth binds the returned state to a short-lived HttpOnly cookie', async () => {
  const response = await begin({request:new Request('https://quanelectrical.com/api/auth'),env:{GITHUB_CLIENT_ID:'client'}});
  assert.equal(response.status,302);
  const state=new URL(response.headers.get('Location')).searchParams.get('state');
  assert.ok(state.length>=32);
  const cookie=response.headers.get('Set-Cookie');
  assert.ok(cookie?.includes(state));
  assert.match(cookie,/HttpOnly/);
  assert.match(cookie,/Secure/);
  assert.match(cookie,/SameSite=Lax/);
  assert.match(cookie,/Max-Age=600/);
});

test('OAuth refuses a mismatched state before exchanging any authorization code', async () => {
  let calls=0; const original=globalThis.fetch;
  globalThis.fetch=async()=>{calls++;return Response.json({access_token:'must-not-exist'})};
  try {
    const response=await callback({request:new Request('https://quanelectrical.com/api/callback?code=code&state=wrong',{headers:{cookie:'__Host-qe_oauth_state=expected'}}),env:{GITHUB_CLIENT_ID:'client',GITHUB_CLIENT_SECRET:'secret'}});
    assert.equal(response.status,400);
    assert.equal(calls,0);
    assert.ok(!(await response.text()).includes('must-not-exist'));
  } finally {globalThis.fetch=original}
});

test('OAuth callback sends credentials only to the same-origin opener', async () => {
  const original=globalThis.fetch;
  globalThis.fetch=async()=>Response.json({access_token:'test-token'});
  try {
    const response=await callback({request:new Request('https://quanelectrical.com/api/callback?code=code&state=expected',{headers:{cookie:'__Host-qe_oauth_state=expected'}}),env:{GITHUB_CLIENT_ID:'client',GITHUB_CLIENT_SECRET:'secret'}});
    assert.equal(response.status,200);
    const html=await response.text();
    assert.match(html,/event\.origin !== origin/);
    assert.match(html,/event\.source !== window\.opener/);
    assert.ok(!html.includes("postMessage('authorizing:github', '*')"));
    assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.match(response.headers.get('Set-Cookie'),/Max-Age=0/);
  } finally {globalThis.fetch=original}
});
