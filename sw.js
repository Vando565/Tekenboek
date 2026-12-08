/* Bewaart een kopie van de app op de tablet, zodat hij ook zonder internet werkt.
   Bij een nieuwe versie: het versienummer hieronder ophogen. */
const V = 'tekenboek-v12';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const WACHT = 2500;   /* zolang wachten we op internet voor we de bewaarde kopie tonen */

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V)
    .then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const bewaar = (r, res) => {
  if (res && (res.ok || res.type === 'opaque')) {
    const kopie = res.clone();
    caches.open(V).then(c => c.put(r, kopie)).catch(() => {});
  }
  return res;
};

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;

  /* De app zelf: eerst het internet proberen, zodat een nieuwe versie meteen binnenkomt.
     Duurt dat te lang of is er geen verbinding, dan tonen we de bewaarde kopie. */
  let deAppZelf = r.mode === 'navigate';
  try { deAppZelf = deAppZelf || new URL(r.url).pathname.replace(/\/$/, '').endsWith('index.html'); } catch (x) {}

  if (deAppZelf) {
    e.respondWith(new Promise(klaar => {
      let af = false;
      const klaarMet = p => { if (!af) { af = true; klaar(p); } };
      const uitKopie = () => caches.match(r)
        .then(hit => hit || caches.match('./index.html'))
        .then(hit => hit || caches.match('./'))
        .then(hit => hit || fetch(r));
      const tik = setTimeout(() => klaarMet(uitKopie()), WACHT);
      fetch(r).then(res => { clearTimeout(tik); bewaar(r, res); klaarMet(res); })
              .catch(() => { clearTimeout(tik); klaarMet(uitKopie()); });
    }));
    return;
  }

  /* Prentjes, lettertype en de rest: meteen uit de kopie, ondertussen op de achtergrond vernieuwen. */
  e.respondWith(caches.match(r).then(hit => {
    const net = fetch(r).then(res => bewaar(r, res)).catch(() => hit);
    return hit || net;
  }));
});
