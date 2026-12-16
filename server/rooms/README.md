# Dynamax rooms service

Small Node 22 service, no dependencies. Keeps the state of a raid party in memory (rooms expire after 4 idle hours) and streams it to everyone in the room.
API is described at the top of `server.mjs`. Test: `node --test server/rooms/rooms.test.mjs`. Try it: `node server/rooms/server.mjs` and `node server/rooms/fake-capturer.mjs http://127.0.0.1:8780`.

## Deploy on the Hetzner server (not done yet)
1. Copy `server/rooms/` to `/opt/poke-utilities/rooms/` (outside `/opt/poke-utilities/repo`, which the site deploy rsync --delete manages).
2. `/etc/systemd/system/poke-rooms.service`: `ExecStart=/usr/bin/node /opt/poke-utilities/rooms/server.mjs`, `Restart=always`, `User=nobody`, `Environment=PORT=8780`.
3. In the `pokeutilities.com` Caddy block, before the file server: `handle /api/rooms* { reverse_proxy 127.0.0.1:8780 { flush_interval -1 } }` (no buffering, for SSE). `caddy validate`, then reload; check smashtourney.live too.
