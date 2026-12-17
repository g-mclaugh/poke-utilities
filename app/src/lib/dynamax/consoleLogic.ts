import { Advisor } from './advisor';
import { HP_FRAC, ROW_SIZES } from './types';
import { FOE_HP, statsAt } from './calc';
import { layoutLair } from './lair';
import makeLogic from './logic.gen';
import type { DexData } from './types';

/**
 * The console page's own advice code (core/logic.js, synced as logic.gen.ts) running on the site's copy of the advisor.
 * `s` is a console state (what /api/state calls `state`), `ctl` its control settings: for a room that is one player's `view`.
 */
export interface ConsoleLogic {
  compute(s: any, ctl: any, data: DexData, foes: any): any;
  computePick(s: any, ctl: any, data: DexData, memo: any): any;
  computeFight(s: any, ctl: any, data: DexData, memo: any): any;
  computeItems(s: any, ctl: any, data: DexData, memo: any): any;
  computeSwap(s: any, ctl: any, data: DexData, foes: any): any;
  computeScientist(s: any, ctl: any, data: DexData): any;
  computeTeam(s: any, ctl: any, data: DexData, foes: any, memo: any): any;
  kindsOf(s: any, ctl: any): any[];
  chipHelp(c: { t: string; from?: string | null; title?: string }): string;
  fightState(s: any, ctl: any, data: DexData): { me: any[]; foe: any[]; field: any[]; order: any[]; trickRoom: boolean };
  damageCheck(obs: any[], data: DexData): { rows: any[]; used: number; factors: { normal: number; max: number }; counts: { normal: number; max: number } };
  ranksOf(s: any, ctl: any, id: string): { general: number; generalGrade: string; run: number | null; runGrade: string } | null;
}
/** One instance per viewer: the logic keeps its own small caches (the advisor, the last route it chose). */
export function makeConsoleLogic(): ConsoleLogic {
  return makeLogic({ Advisor, HP_FRAC, ROW_SIZES, FOE_HP, layoutLair, statsAt });
}
