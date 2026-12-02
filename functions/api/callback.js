/** Same-origin OAuth popup handshake shared by Decap CMS and the owner dashboard. */
function loginPageHtml(status, payload, origin) {
  const message = JSON.stringify(`authorization:github:${status}:${JSON.stringify(payload)}`).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Signing in | Quan Electrical</title></head><body>
<p>Completing sign-in. Return to the website when this window closes.</p>
<script>(function () {
  const origin = ${JSON.stringify(origin)};
  function receiveMessage(event) {
    if (event.origin !== origin || event.source !== window.opener) return;
    window.opener.postMessage(${message}, origin);
    window.removeEventListener('message', receiveMessage);
  }
  window.addEventListener('message', receiveMessage);
  if (window.opener) window.opener.postMessage('authorizing:github', origin);
})();</script></body></html>`;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const headers = {
    'Content-Type': 'text/html;charset=UTF-8',
    'Cache-Control': 'no-store',
    'Set-Cookie': '__Host-qe_oauth_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  };
  const state = url.searchParams.get('state');
  const expected = request.headers.get('Cookie')?.split(';').map(v => v.trim()).find(v => v.startsWith('__Host-qe_oauth_state='))?.split('=')[1];
  if (!state || !expected || state !== expected) {
    return new Response('Sign-in expired or could not be verified. Close this window and sign in again.', { status: 400, headers });
  }
  const reply = (status, data) => new Response(loginPageHtml(status, data, url.origin), { headers });
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return reply('error', { error: 'Owner sign-in has not been configured.' });
  if (url.searchParams.get('error')) return reply('error', { error: 'GitHub sign-in was cancelled.' });
  const code = url.searchParams.get('code');
  if (!code) return reply('error', { error: 'Missing authorization code.' });
  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'QuanElectrical-Owner' },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: `${url.origin}/api/callback` }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json();
    if (!response.ok || !data.access_token) return reply('error', { error: 'GitHub could not complete sign-in. Please try again.' });
    return reply('success', { provider: 'github', token: data.access_token });
  } catch {
    return reply('error', { error: 'GitHub is temporarily unavailable. Please try again.' });
  }
}
