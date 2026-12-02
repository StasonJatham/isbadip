export async function onRequest({ params }) {
  const path = Array.isArray(params.path) ? params.path.join('/') : params.path;
  if (!/^(attackers\.json|offensive-ai\/lookup\.json|bad\/domains\/[a-z0-9_]\.json|annoying\/domains\/[a-z0-9_]\.json)$/.test(path || '')) {
    return new Response('not found', { status: 404 });
  }
  const upstream = `https://raw.githubusercontent.com/StasonJatham/blocklist-hub/main/${path}`;
  const res = await fetch(upstream, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!res.ok) return new Response('dataset unavailable', { status: res.status === 404 ? 404 : 502 });
  return new Response(res.body, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'access-control-allow-origin': '*',
    },
  });
}
