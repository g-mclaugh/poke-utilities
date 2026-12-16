// Pretends to be a console in a room, for testing a viewer: node fake-capturer.mjs <baseUrl> [code key]
const base = process.argv[2] || 'http://127.0.0.1:8780';
let code = process.argv[3], key = process.argv[4];
const post = (p, b) => fetch(base + p, { method: 'POST', body: JSON.stringify(b) }).then((r) => r.json());
if (!code) { ({ code, key } = await post('/api/rooms', {})); console.log('room', code, 'key', key); }
let fight = 1, hp = 1;
setInterval(async () => {
  hp = Math.max(0.1, hp - 0.15); if (hp <= 0.1) { fight = fight % 4 + 1; hp = 1; }
  await post(`/api/rooms/${code}/shared`, { key, src: 'fake', t: Date.now(), patch: { fight_no: fight, hearts: 3 } });
  await post(`/api/rooms/${code}/player/0`, { key, t: Date.now(), value: { hp } });
  console.log('sent fight', fight, 'hp', hp.toFixed(2));
}, 2000);
