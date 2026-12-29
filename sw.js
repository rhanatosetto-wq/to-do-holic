/* Deixa o To Do Holic abrir sem internet e recebe os avisos (push). A versão é trocada pelo montar.py. */
const VERSAO = 'todoholic-d4591d47b5', LIGACAO = 'todoholic-ligacao';
const BASE = ['./', 'manifest.json', 'icones/icone-192.png', 'icones/icone-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => k.startsWith('todoholic-') && k !== VERSAO && k !== LIGACAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\.apk$|versao\.json$/.test(u.pathname)) return; // o instalador nunca entra no lugar da página
  // página: internet primeiro (até 3 s), cópia guardada se faltar; resto: cópia primeiro
  if (e.request.mode === 'navigate') return e.respondWith((async () => {
    const c = await caches.open(VERSAO), rede = fetch(e.request).then(r => { if (r.ok) c.put('./', r.clone()); return r; });
    const guardada = await c.match('./'); if (!guardada) return rede;
    return Promise.race([rede.catch(() => guardada), new Promise(ok => setTimeout(() => ok(guardada), 3000))]);
  })());
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});

async function buscarAvisos() {
  const r = await (await caches.open(LIGACAO)).match('chave'); if (!r) return [];
  const l = await r.json(), x = await fetch(l.u, {method: 'POST', body: JSON.stringify({chave: l.k, acao: 'avisos'})});
  return (await x.json()).avisos || [];
}
self.addEventListener('push', e => e.waitUntil((async () => {
  const abertos = await self.clients.matchAll({type: 'window'}), apple = /iPhone|iPad|Macintosh.*Safari/.test(navigator.userAgent) && !/Chrome|Firefox/.test(navigator.userAgent);
  if (!apple && abertos.some(c => c.visibilityState === 'visible')) return; // a própria tela já avisa; a Apple exige mostrar sempre
  let L = []; try { L = await buscarAvisos(); } catch (x) {}
  const guarda = await caches.open(LIGACAO), jaR = await guarda.match('vistos'), ja = jaR ? await jaR.json() : [];
  const chave = a => a.chave + '@' + a.quando, novos = L.filter(a => !ja.includes(chave(a)));
  await guarda.put('vistos', new Response(JSON.stringify(L.map(chave))));
  const mostrar = novos.length ? novos : [{tipo: 'geral', texto: L.length ? L[0].texto : 'Tem um lembrete para você.'}];
  await Promise.all(mostrar.map(a => self.registration.showNotification('To Do Holic', {body: a.texto, tag: 'todoholic-' + a.tipo, renotify: true, requireInteraction: a.tipo === 'item' || a.tipo === 'timer', vibrate: [200, 100, 200], icon: 'icones/icone-192.png', badge: 'icones/selo-96.png', lang: 'pt-BR', data: {tipo: a.tipo}, actions: a.tipo === 'agua' ? [{action: 'bebi', title: 'Bebi'}] : []})));
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close(); const bebi = e.action === 'bebi';
  e.waitUntil((async () => {
    const c = (await self.clients.matchAll({type: 'window', includeUncontrolled: true}))[0];
    if (c) { await c.focus().catch(() => {}); if (bebi) c.postMessage({bebi: 1}); } else await self.clients.openWindow(bebi ? './#bebi' : './');
  })());
});
