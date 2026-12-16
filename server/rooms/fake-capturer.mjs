// Pretends to be a console in a room, for testing a viewer: node fake-capturer.mjs <baseUrl> [code]
const base = process.argv[2] || 'http://127.0.0.1:8780';
let code = process.argv[3];
const post = (p, b) => fetch(base + p, { method: 'POST', body: JSON.stringify(b) }).then((r) => r.json());
if (!code) { code = (await post('/api/rooms', {})).code; console.log('room', code); }
let fight = 1, hp = 1;
setInterval(async () => {
  hp = Math.max(0.1, hp - 0.15); if (hp <= 0.1) { fight = fight % 4 + 1; hp = 1; }
  await post(`/api/rooms/${code}/shared`, { src: 'fake', t: Date.now(), patch: { fight_no: fight, hearts: 3 } });
  await post(`/api/rooms/${code}/player/0`, { t: Date.now(), value: { hp } });
  console.log('sent fight', fight, 'hp', hp.toFixed(2));
}, 2000);
