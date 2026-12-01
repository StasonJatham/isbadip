export async function onRequest() {
  const upstream = 'https://raw.githubusercontent.com/StasonJatham/home-threat-intel/main/attackers.json';
  const res = await fetch(upstream, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!res.ok) return new Response('dataset unavailable', { status: 502 });
  return new Response(res.body, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'access-control-allow-origin': '*',
    },
  });
}
