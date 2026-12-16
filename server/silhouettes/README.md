# Silhouette review queue

Dynamax consoles upload newly learnt silhouettes here (zip, same format as "Export new silhouettes"). Nothing is added to the library
automatically: the maintainer runs `tools/fetch_silhouettes.py` in the dynamax-console repo, reviews, imports, then `--done`.
Checks on upload: zip central directory only lists `silhouettes/**.png`, `info.json`, `silhouettes/types.json`; max 8 MB, 400 files; 12 uploads per IP per hour; queue capped at 600 files / 400 MB. Test: `node --test server/silhouettes/silhouettes.test.mjs`.

## Deployed on the Hetzner server
Live at `https://pokeutilities.com/api/silhouettes` (checked 2026-12-16: `GET /queue` without a token answers 403 `maintainer only`,
`OPTIONS /upload` answers 204).

**Changes are not deployed automatically.** `.github/workflows/deploy-hetzner.yml` only ships `app/`. After changing anything in
`server/silhouettes/`, copy it to `/opt/poke-utilities/silhouettes-svc/` on the server and restart the service's systemd unit by hand,
then check that `GET /api/silhouettes/queue` without a token still answers 403.

### How it was set up (for a rebuild)
1. Copy `server/silhouettes/` to `/opt/poke-utilities/silhouettes-svc/`; data in `/opt/poke-utilities/silhouettes/` (owned by `nobody`), with a random `admin-token` file (mode 600, readable by the service user).
2. systemd unit like poke-rooms: `Environment=PORT=8781 SIL_DIR=/opt/poke-utilities/silhouettes ADMIN_TOKEN_FILE=/opt/poke-utilities/silhouettes/admin-token`.
3. Caddy, in the `pokeutilities.com` block next to the rooms rule: `handle /api/silhouettes* { request_body { max_size 9MB } reverse_proxy 127.0.0.1:8781 }`. `caddy validate`, reload, check smashtourney.live.
