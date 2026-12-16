/** Every node of the lair has a letter of its own: fight 1 is A-B, fight 2 is C-F, fight 3 is G-J. */
const ROWS = ['AB', 'CDEF', 'GHIJ'];
export const nodeLetter = (f: number, k: number): string => ROWS[f]?.[k] ?? '?';
/** A path never leads to the path at the opposite end of the next row (A to D or D to A), and no path leads to more than 3. */
export const MAX_OUT = 3;
export const linkAllowed = (k: number, j: number): boolean => Math.abs(k - j) !== 3;
