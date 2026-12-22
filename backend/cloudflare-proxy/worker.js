// Revelis API edge proxy (Cloudflare Worker)
// ------------------------------------------
// Purpose: front the Railway backend with Cloudflare's edge so mobile clients
// get a lean TLS handshake and Cloudflare's robust handling of flaky cellular
// links. The phone connects to *.workers.dev (works reliably); this Worker then
// forwards to Railway server-to-server (that hop is fine — the only broken link
// is phone -> Railway's raw *.up.railway.app edge).
//
// It is a transparent pass-through: same path, query, method, headers, body,
// status, and response body. Nothing about the app's requests changes except
// the host it points at.

const ORIGIN = 'https://revelis-backend-production-528b.up.railway.app';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const target = ORIGIN + url.pathname + url.search;

    // WebSocket upgrade (e.g. /ws/vibes): hand the original request straight
    // through so Cloudflare tunnels the socket to the origin.
    if ((request.headers.get('Upgrade') || '').toLowerCase() === 'websocket') {
      return fetch(target, request);
    }

    // Copy inbound headers but drop Host — fetch() sets the correct Host for the
    // origin from `target`. Forwarding the workers.dev Host would misroute at
    // Railway.
    const headers = new Headers(request.headers);
    headers.delete('Host');

    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';

    const originResponse = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
      // Required when streaming a request body to a subrequest.
      ...(hasBody ? { duplex: 'half' } : {}),
    });

    // Return the origin response verbatim (mutable copy so the body streams).
    return new Response(originResponse.body, {
      status: originResponse.status,
      statusText: originResponse.statusText,
      headers: originResponse.headers,
    });
  },
};
