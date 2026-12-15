// Where static assets (sprites, terrain, data JSON) live. During the preview they are shared with the legacy site at the repo root,
// so the new app doesn't duplicate 55 MB of images. At cutover these move into /static and this becomes the app base.
export const ASSET_BASE: string = import.meta.env.VITE_ASSET_BASE ?? '/poke-utilities';
export const asset = (p: string) => `${ASSET_BASE}/${p.replace(/^\//, '')}`;
