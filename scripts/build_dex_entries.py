#!/usr/bin/env python3
"""Builds data/dex_entries.json: one dex entry per National Dex species (types, abilities, base stats,
size, breeding facts, evolution line), from PokeAPI's own api-data repo on GitHub.
Run from the repo root: python3 scripts/build_dex_entries.py"""
import json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

B = 'https://raw.githubusercontent.com/PokeAPI/api-data/master/data/api/v2'
LAST = 1025

def get(path):
    for i in range(4):
        try:
            with urllib.request.urlopen(f'{B}/{path}/index.json', timeout=30) as r:
                return json.load(r)
        except Exception as e:
            if i == 3: raise
def en(lst, key):
    for x in lst:
        if x['language']['name'] == 'en': return x[key]
    return ''
def num(url): return int(url.rstrip('/').split('/')[-1])
cap = lambda s: ' '.join(w.capitalize() for w in s.replace('-', ' ').split())

def one(d):
    sp = get(f'pokemon-species/{d}')
    default = next(v for v in sp['varieties'] if v['is_default'])['pokemon']['url']
    pk = get(f'pokemon/{num(default)}')
    return d, sp, pk

with ThreadPoolExecutor(16) as ex: rows = list(ex.map(one, range(1, LAST + 1)))
chains = sorted({num(sp['evolution_chain']['url']) for _, sp, _ in rows})
with ThreadPoolExecutor(16) as ex: chain_data = dict(zip(chains, ex.map(lambda c: get(f'evolution-chain/{c}'), chains)))

def how(det):
    out = []
    t = det['trigger']['name']
    if det.get('item'): out.append(f"use {cap(det['item']['name'])}")
    if det.get('min_level'): out.append(f"level {det['min_level']}")
    if t == 'trade': out.append('trade' + (f" holding {cap(det['held_item']['name'])}" if det.get('held_item') else ''))
    elif det.get('held_item'): out.append(f"holding {cap(det['held_item']['name'])}")
    if det.get('min_happiness'): out.append('high friendship')
    if det.get('min_affection'): out.append('high affection')
    if det.get('time_of_day'): out.append(det['time_of_day'] + 'time')
    if det.get('known_move'): out.append(f"knowing {cap(det['known_move']['name'])}")
    if det.get('known_move_type'): out.append(f"knowing a {cap(det['known_move_type']['name'])} move")
    if det.get('location'): out.append(f"at {cap(det['location']['name'])}")
    if det.get('min_beauty'): out.append('high beauty')
    if det.get('gender') in (1, 2): out.append('female' if det['gender'] == 1 else 'male')
    if det.get('needs_overworld_rain'): out.append('while raining')
    if det.get('turn_upside_down'): out.append('console upside down')
    if det.get('party_species'): out.append(f"with {cap(det['party_species']['name'])} in the party")
    if det.get('party_type'): out.append(f"with a {cap(det['party_type']['name'])} Pokémon in the party")
    if det.get('relative_physical_stats') is not None: out.append({1: 'Attack > Defense', -1: 'Defense > Attack', 0: 'Attack = Defense'}[det['relative_physical_stats']])
    if t == 'other' and not out: out.append('special condition')
    if t not in ('level-up', 'use-item', 'trade', 'other') and not out: out.append(cap(t))
    return ', '.join(out) or 'level up'

def walk(node):
    return {'d': num(node['species']['url']), 'how': ' or '.join(dict.fromkeys(how(x) for x in node['evolution_details'])), 'to': [walk(c) for c in node['evolves_to']]}

STATS = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']
mons = {}
for d, sp, pk in rows:
    mons[d] = {
        'n': en(sp['names'], 'name') or cap(sp['name']), 'g': en(sp['genera'], 'genus'),
        't': [t['type']['name'] for t in sorted(pk['types'], key=lambda x: x['slot'])],
        'a': [[cap(a['ability']['name']), a['is_hidden']] for a in sorted(pk['abilities'], key=lambda x: x['slot'])],
        's': [next(s['base_stat'] for s in pk['stats'] if s['stat']['name'] == k) for k in STATS],
        'h': pk['height'], 'w': pk['weight'], 'gen': num(sp['generation']['url']),
        'gr': sp['gender_rate'], 'cr': sp['capture_rate'], 'hap': sp['base_happiness'], 'hatch': sp['hatch_counter'],
        'egg': [cap(e['name']) for e in sp['egg_groups']], 'grow': cap(sp['growth_rate']['name']),
        'ev': num(sp['evolution_chain']['url']),
        'cat': 'mythical' if sp['is_mythical'] else 'legendary' if sp['is_legendary'] else 'baby' if sp['is_baby'] else '',
        'dex': {e['pokedex']['name']: e['entry_number'] for e in sp['pokedex_numbers']},
    }
out = {'mons': mons, 'chains': {c: walk(v['chain']) for c, v in chain_data.items()}}
json.dump(out, open('data/dex_entries.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(mons), 'species,', len(chains), 'chains')

# data/dex_slugs.json: the /pokemon/<slug> address of each species by dex number (index 0 = #1), the same slugs the site builds its pages with
import unicodedata
def slug(n):
    n = n.replace('♀', '-f').replace('♂', '-m').lower()
    n = ''.join(c for c in unicodedata.normalize('NFD', n) if unicodedata.category(c) != 'Mn')
    return re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', n))
slugs = [slug(mons[d]['n']) for d in range(1, LAST + 1)]
assert len(set(slugs)) == LAST
json.dump(slugs, open('data/dex_slugs.json', 'w'), separators=(',', ':'))
