#!/usr/bin/env python3
"""Builds data/dynamax_adventures.json for the Dynamax Adventures advisor.

Sources
- Serebii (https://serebii.net/swordshield/dynamaxadventurespokemon.shtml): every rental / opposing Pokémon (level, types,
  ability, four moves) and the final bosses (Lv 70, four moves).
- PokeAPI: base stats, current move data and the type chart.

Run:  python3 scripts/gen_dynamax.py        (needs network access to serebii.net and pokeapi.co)
"""
import html, json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'data' / 'dynamax_adventures.json'
SEREBII = 'https://serebii.net/swordshield/dynamaxadventurespokemon.shtml'
API = 'https://pokeapi.co/api/v2/'


def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'shiny-utilities-data-build'}), timeout=40) as r:
                return r.read().decode('utf-8', 'ignore')
        except Exception as e:  # noqa: BLE001
            if i == tries - 1:
                raise
    return ''


def api(path):
    return json.loads(get(API + path))


def norm(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


# ---------------------------------------------------------------- Serebii
page = get(SEREBII)
cut = page.find('List of Final Boss')
CELL = '<td valign="bottom"><table>'


def parse(chunk):
    out = []
    for b in chunk.split(CELL)[1:]:
        m = re.search(r'href="/pokedex-swsh/([^/"]+)/"><img src="/swordshield/pokemon/small/([^"]+)\.png"', b)
        name = re.search(r'<td align="center"><a href="/pokedex-swsh/[^"]+/">([^<]+)</a>', b)
        head = b.split('abilitydex')[0]
        out.append(dict(
            slug=m.group(1), img=m.group(2), name=html.unescape(name.group(1)),
            types=re.findall(r'/pokedex-bw/type/(\w+)\.gif', head),
            ability=html.unescape(re.search(r'abilitydex/[^"]+">([^<]+)<', b).group(1)).strip(),
            level=int(re.search(r'Level (\d+)', b).group(1)),
            moves=[html.unescape(x) for x in re.findall(r'attackdex-swsh/[^"]+">([^<]+)<', b)]))
    return out


rentals, bosses = parse(page[:cut]), parse(page[cut:])
assert len(rentals) > 200 and len(bosses) > 40, (len(rentals), len(bosses))

# ---------------------------------------------------------------- PokeAPI names
FORM = {'a': '-alola', 'g': '-galar', 'm': '-midnight', 'b': '-blue-striped', 'e': '', 'gi': ''}
SPECIAL = {'mr.mime': 'mr-mime', 'tapubulu': 'tapu-bulu', 'tapufini': 'tapu-fini', 'tapukoko': 'tapu-koko', 'tapulele': 'tapu-lele',
           'gourgeist': 'gourgeist-average', 'indeedee': 'indeedee-male', 'morpeko': 'morpeko-full-belly', 'toxtricity': 'toxtricity-amped',
           'lycanroc': 'lycanroc-midnight', 'basculin': 'basculin-blue-striped', 'necrozma': 'necrozma', 'zygarde': 'zygarde-50',
           'kyurem': 'kyurem', 'giratina': 'giratina-altered', 'tornadus': 'tornadus-incarnate', 'thundurus': 'thundurus-incarnate',
           'landorus': 'landorus-incarnate', 'mimikyu': 'mimikyu-disguised', 'rotom': 'rotom', 'cramorant': 'cramorant'}


def api_name(e):
    suffix = e['img'].split('-')[1] if '-' in e['img'] else ''
    base = e['slug']
    if suffix in ('a', 'g') and base not in SPECIAL:
        return base + FORM[suffix]
    if suffix == 'g' and base == 'mr.mime':
        return 'mr-mime-galar'
    if suffix in ('m', 'b'):
        return base + FORM[suffix]
    return SPECIAL.get(base, base)


need = sorted({api_name(e) for e in rentals + bosses})


def can_evolve(species_name):
    """True when the species still has an evolution (Eviolite works on it)."""
    sp = api('pokemon-species/' + species_name)
    chain = api('evolution-chain/' + sp['evolution_chain']['url'].rstrip('/').split('/')[-1])['chain']
    stack = [chain]
    while stack:
        n = stack.pop()
        if n['species']['name'] == sp['name']:
            return bool(n['evolves_to'])
        stack.extend(n['evolves_to'])
    return False


def stats(n):
    try:
        d = api('pokemon/' + n)
    except Exception:  # noqa: BLE001
        # a species whose default form carries a suffix (e.g. jellicent-male): ask the species for its default variety
        sp = api('pokemon-species/' + n)
        d = api('pokemon/' + next(v['pokemon']['name'] for v in sp['varieties'] if v['is_default']))
    s = {x['stat']['name']: x['base_stat'] for x in d['stats']}
    species = d['species']['name']
    return n, [s['hp'], s['attack'], s['defense'], s['special-attack'], s['special-defense'], s['speed']], d['id'], d['weight'], can_evolve(species)


with ThreadPoolExecutor(12) as ex:
    base = {n: (st, pid, w, nfe) for n, st, pid, w, nfe in ex.map(stats, need)}

# ---------------------------------------------------------------- moves
ALL = {norm(m['name']): m['url'].split('/')[-2] for m in api('move?limit=2000')['results']}
want = sorted({m for e in rentals + bosses for m in e['moves']})
ALIASES = {'doubleedge': 'doubleedge', 'viceGrip': 'vicegrip'}


def move(name):
    key = norm(name)
    mid = ALL.get(key)
    if not mid:
        raise SystemExit('unknown move ' + name)
    d = api('move/' + mid)
    cur = dict(power=d['power'], acc=d['accuracy'], pp=d['pp'], type=d['type']['name'])
    # PokeAPI's past_values are unreliable for Sword/Shield (e.g. Solar Beam at 200), so the current values are used.
    meta = d.get('meta') or {}
    eff = next((x['short_effect'] for x in d['effect_entries'] if x['language']['name'] == 'en'), '')
    eff = eff.replace('$effect_chance%', str(d.get('effect_chance') or '')).replace('  ', ' ')
    out = dict(name=name, type=cur['type'], cat=d['damage_class']['name'], power=cur['power'] or 0, acc=cur['acc'], pp=cur['pp'],
               prio=d['priority'], target=d['target']['name'], effect=eff)
    if meta.get('ailment') and meta['ailment']['name'] != 'none':
        out['ail'] = meta['ailment']['name']
        out['ailChance'] = meta.get('ailment_chance') or 100
    if d.get('stat_changes'):
        out['stat'] = [[c['stat']['name'], c['change']] for c in d['stat_changes']]
        out['statChance'] = meta.get('stat_chance') or 100
    if meta.get('min_hits'):
        out['hits'] = [meta['min_hits'], meta['max_hits']]
    if meta.get('drain'):
        out['drain'] = meta['drain']
    if meta.get('healing'):
        out['heal'] = meta['healing']
    if meta.get('flinch_chance'):
        out['flinch'] = meta['flinch_chance']
    if meta.get('crit_rate'):
        out['crit'] = meta['crit_rate']
    return name, out


with ThreadPoolExecutor(12) as ex:
    moves = dict(ex.map(move, want))

# ---------------------------------------------------------------- type chart
TYPES = ['normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy']
chart = {}
for t in TYPES:
    rel = api('type/' + t)['damage_relations']
    row = {}
    for k, v in (('double_damage_to', 2), ('half_damage_to', 0.5), ('no_damage_to', 0)):
        for x in rel[k]:
            row[x['name']] = v
    chart[t] = row


def entry(e, boss):
    n = api_name(e)
    st, pid, w, nfe = base[n]
    suffix = e['img'].split('-')[1] if '-' in e['img'] else ''
    form = {'a': 'Alolan', 'g': 'Galarian', 'm': 'Midnight', 'b': 'Blue-Striped', 'e': 'East Sea', 'gi': ''}.get(suffix, '')
    if e['slug'] == 'basculin' and not form:
        form = 'Red-Striped'      # the plain one is red-striped: named, so it is never read as "Basculin, either form"
    return dict(
        id=e['img'], slug=e['slug'], dex=int(e['img'].split('-')[0]), name=e['name'], form=form, gmax=suffix == 'gi',
        types=e['types'], ability=e['ability'], level=e['level'], moves=e['moves'], stats=st, weight=w, nfe=nfe, boss=boss)


data = dict(
    source=dict(serebii=SEREBII, note='Levels, abilities, types and movesets from Serebii; base stats and move data from PokeAPI (current values).'),
    types=TYPES, chart=chart,
    rentals=[entry(e, False) for e in rentals],
    bosses=[entry(e, True) for e in bosses],
    moves=moves)
OUT.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False))
print('wrote', OUT, OUT.stat().st_size // 1024, 'KB;', len(rentals), 'rentals,', len(bosses), 'bosses,', len(moves), 'moves')
