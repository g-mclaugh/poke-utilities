# Progress sync service

Keeps one saved copy of a person's site data (the same keys the Backup page exports: `sv_*` and `shinydex.*`) under a 16-character sync code, so progress survives a cleared browser or a new device. No accounts and no email: the code is the key, and only its SHA-256 is on disk.

Small Node 22+ service, no dependencies. One JSON file per saved copy in `SYNC_DIR`, written atomically (temp file + rename). API is at the top of `server.mjs`; the client is `app/src/lib/sync.ts`, the UI is the Backup page plus `SyncBanner.svelte`.

- Test: `node --test server/sync/sync.test.mjs` (server) and `npx vitest run src/lib/sync.test.ts` in `app/` (client).
- Try it: `node server/sync/server.mjs` (data goes in `server/sync/data/`, git-ignored), then `npm run dev` in `app/`. Vite proxies `/api/sync` to port 8782.
- Limits: 4 MB per saved copy, 500 keys, 20 saves a minute per code, 10 new codes an hour per sender, 20 wrong codes per 10 minutes per sender, 50,000 saved copies in all.

## On the Hetzner server (deployed 2026-12-17)
- Code: `/opt/poke-utilities/sync/` (`store.mjs`, `server.mjs`), outside `/opt/poke-utilities/repo`, which the site deploy's `rsync --delete` manages. The site deploy does not update it: after changing the server code, `scp` the two files there and run `systemctl restart poke-sync`.
- Service: `/etc/systemd/system/poke-sync.service`, port 8782 (8780 is rooms, 8781 is silhouettes). It runs as its own system user `poke-sync`, with the same hardening as the other two services, and can write only to its data folder.
- Data: `/var/lib/poke-sync` (mode 700, owned by `poke-sync`). This folder is everyone's saved progress.
- Caddy: `handle /api/sync* { request_body { max_size 8MB }; reverse_proxy 127.0.0.1:8782 }` in the `pokeutilities.com` block, before `/api/rooms*`.
- Backups: `/etc/cron.daily/poke-sync-backup` writes `/var/backups/poke-sync/poke-sync-YYYY-MM-DD.tar.gz` and keeps 14 days. These copies are on the same disk; copy them elsewhere too to survive losing the server.
- Logs: `journalctl -u poke-sync`.

Sync only works where `/api/sync` reaches this service (pokeutilities.com). On the GitHub Pages copy, the Backup page says so when someone tries it.
