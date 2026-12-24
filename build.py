"""Build data.js for the site.   Run:  python build.py

Sources: orgs.json (the research) and site_descriptions.json (one-line descriptions and
locations for the state and local groups that orgs.json lists without one).
"""
import json, re
from collections import Counter

d = json.load(open('orgs.json', encoding='utf-8'))
extra = {e['name']: e for e in json.load(open('site_descriptions.json', encoding='utf-8'))}
orgs = {o['name']: o for o in d['orgs']}

# YIMBY Action chapters are not separate organisations: a gift goes to YIMBY Action.
CHAPTERS = {'Abundant Housing Illinois', 'Abundant Housing Atlanta'}

# Groups in orgs.json that belong on the atlas but not in the state housing table.
ATLAS = {
    'SPUR': ('California', 'local', 'San Francisco'),
    'Prosperity California': ('California', 'statewide', ''),
    'California Forward (CA FWD)': ('California', 'statewide', ''),
    'Casita Coalition': ('California', 'statewide', ''),
    'Terner Center for Housing Innovation (UC Berkeley)': ('California', 'statewide', 'Berkeley'),
    'EdVoice': ('California', 'statewide', ''),
    'SF Parent Coalition': ('California', 'local', 'San Francisco'),
    'Families In Schools': ('California', 'local', 'Los Angeles'),
    'NYU Furman Center': ('New York', 'local', 'New York'),
    'Regional Plan Association': ('New York', 'local', 'New York'),
    'Prichard Committee': ('Kentucky', 'statewide', ''),
    'Maryland READS': ('Maryland', 'statewide', ''),
    "The Parents' Campaign Research and Education Fund": ('Mississippi', 'statewide', ''),
    'Think New Mexico': ('New Mexico', 'statewide', ''),
    'A+ Education Partnership': ('Alabama', 'statewide', ''),
    'Govern For California': ('California', 'statewide', ''),
    'Committee of Seventy': ('Pennsylvania', 'statewide', ''),
    'FairVote Minnesota': ('Minnesota', 'statewide', ''),
    'CHANGE Illinois': ('Illinois', 'statewide', ''),
    'Ranked Choice Voting Maryland': ('Maryland', 'statewide', ''),
    'Alaskans for Better Elections': ('Alaska', 'statewide', ''),
    "BetaNYC": ("New York", "local", "New York"),
    "Better Ballot SC": ("South Carolina", "statewide", ""),
    "Better Boundaries": ("Utah", "statewide", ""),
    "CLOUT (Citizens of Louisville Organized and United Together)": ("Kentucky", "local", "Louisville"),
    "Cal RCV": ("California", "statewide", ""),
    "Center for an Urban Future": ("New York", "local", "New York"),
    "Citizens Union": ("New York", "statewide", ""),
    "Colorado Kids Identified with Dyslexia (COKID)": ("Colorado", "statewide", ""),
    "Decoding Dyslexia Oregon": ("Oregon", "statewide", ""),
    "FairVote Illinois": ("Illinois", "statewide", ""),
    "FairVote Washington": ("Washington", "statewide", ""),
    "Independent Voter Project": ("California", "statewide", ""),
    "MassPotential": ("Massachusetts", "statewide", ""),
    "NH Ranked Choice Voting": ("New Hampshire", "statewide", ""),
    "NM Voters First": ("New Mexico", "statewide", ""),
    "Ocean State RCV": ("Rhode Island", "statewide", ""),
    "Parents for Reading Justice": ("Ohio", "local", "Upper Arlington"),
    "ProRep Coalition": ("California", "statewide", ""),
    "Rank MI Vote": ("Michigan", "statewide", ""),
    "Unite NY": ("New York", "statewide", ""),
    "Voter Choice Arizona": ("Arizona", "statewide", ""),
    "Voter Choice Massachusetts": ("Massachusetts", "statewide", ""),
}
# Which state holds the marker when one group is listed under several.
HOME = {'Sightline Institute': 'Washington', 'Greater Greater Washington': 'District of Columbia',
        'Coalition for Smarter Growth': 'District of Columbia'}

CITIES = {  # lat, lon for local groups not covered by site_descriptions.json
    'San Francisco': (37.775, -122.419), 'Los Angeles': (34.052, -118.244), 'New York': (40.713, -74.006),
}

CATEGORIES = ['YIMBY and land value tax', 'Clean energy abundance', 'AI policy', 'Abundance and state capacity',
              'Transit and construction costs', 'Accelerating science', 'Education reform', 'Health reform',
              'Fiscal sustainability', 'Electoral reform', 'Electing swing-district Democrats',
              'Global health and direct aid']
BY_AREA = {
    'AI policy and politics': 'AI policy', 'Abundance and state capacity': 'Abundance and state capacity',
    'Housing (YIMBY)': 'YIMBY and land value tax', 'State and city housing groups': 'YIMBY and land value tax',
    'Land value tax and land reform': 'YIMBY and land value tax', 'Energy': 'Clean energy abundance',
    'Construction costs': 'Transit and construction costs', 'Transit': 'Transit and construction costs',
    'Science acceleration and public goods': 'Accelerating science',
    'Education (reading, math and advanced classes)': 'Education reform',
    'Health costs and health reform': 'Health reform', 'Federal policy': 'Fiscal sustainability',
    'Democracy reform (nonpartisan or cross-partisan)': 'Electoral reform',
    'Partisan electoral groups (Democratic)': 'Electing swing-district Democrats',
    'EA funds and global health': 'Global health and direct aid',
}
BY_NAME = {
    'American Conservation Coalition': 'Clean energy abundance',
    'Environmental Policy Innovation Center (EPIC)': 'Clean energy abundance',
    'Property and Environment Research Center (PERC)': 'Clean energy abundance',
    'Renaissance Philanthropy': 'Accelerating science', 'Convergent Research': 'Accelerating science',
    'Coefficient Giving multi-donor funds': 'Abundance and state capacity',
    'Longview Philanthropy: Frontier AI Fund': 'AI policy', 'Transformative AI Fund (EA Funds)': 'AI policy',
    'Habitat for Humanity International': 'Global health and direct aid',
}
NOTES = {  # only where the donation link can mislead
    'Alaskans for Better Elections': 'This form pays the c3 Foundation. The days figure comes from the c4 filing.',
    'Citizens Union': 'The page does not say which arm a gift funds.',
    'Seattle Subway': 'This page pays the arm that is not deductible. It links to the deductible Foundation.',
    'Wyoming Neighbors for Housing': 'This form pays the c4. The deductible c3 form is at wyoneighborsfoundation.org/donate-1.',
    'Beltline Rail Now': 'IRS records show a c4, so do not assume a gift is deductible.',
    'CHANGE Illinois': 'The top button pays the c4 Action Fund. Use the tax-deductible button for the c3.',
    'Clean Tomorrow': 'The page does not say whether the c3 or c4 receives the gift.',
    'Abundant Housing LA': 'This page pays the c4. The deductible c3 form is separate.',
    'California YIMBY': 'Pick the c4 or c3 on this page. The main site button goes to a PAC.',
    'Gem State Housing Alliance': 'The giving page names a different legal entity from the one in the filings.',
    'Families USA': 'The page does not say whether the c3 or c4 receives the gift.',
    'Unite America': 'This form may pay the PAC. The c3 Institute has its own form.',
    'Carolina Forward': 'The ActBlue page may not fund the c3.',
    'Open New York': 'This page pays the c4. Deductible gifts go to its Education Fund.',
}


def short(text):
    parts = re.split(r'(?<=[.!?])\s+(?=[A-Z])', (text or '').strip())
    parts = [p for p in parts if not p.startswith(('Suggested to', 'Led by', 'Its sister'))]
    out = parts[0] if parts else ''
    if len(parts) > 1 and len(out) + len(parts[1]) < 170:
        out += ' ' + parts[1]
    return out


def impact(rec):
    s = rec.get('sizing') or {}
    # $10,000 funds two weeks or more: Large; one day or more: Medium; less: Small.
    days = s.get('sort_days_funded')
    label = s.get('label') if days is None else 'Large' if days >= 14 else 'Medium' if days >= 1 else 'Small'
    arms = [a for a in s.get('arms', []) if a.get('display')]
    if not arms:
        detail = 'Estimate; no spending figure'
    elif len(arms) == 1:
        detail = arms[0]['display'].replace('funds', 'funds', 1)
    else:
        lead = arms[0]['display'].split(' funds ')[0]
        detail = lead + ' funds ' + ', '.join(f"{a['display'].split(' funds ')[1]} ({a['arm']})" for a in arms)
    return label, detail, s.get('sort_days_funded') or 0


def deductible(o, h):
    types = ' '.join(o.get('types', [])) if o else (h.get('type') or '')
    flag = o.get('deductible') if o else None
    c3 = 'c3' in types
    other = 'c4' in types or 'PAC' in types or 'political' in types or 'club' in types
    if c3 and other:
        return 'c3 arm only is deductible'
    if flag is True or (c3 and not other):
        return 'Tax-deductible'
    if flag is False or other:
        return 'Not deductible'
    if isinstance(flag, str) and flag.lower().startswith('probably'):
        return 'Probably deductible, unconfirmed'
    return 'Deductibility not checked'


def record(name, h=None):
    o = orgs.get(name)
    src = o or h
    don = (o or {}).get('donation') or (h or {}).get('donation') or {}
    label, detail, sort = impact(o if o and o.get('sizing') else (h or o))
    status = don.get('status')
    action = 'Contact to give' if status in ('by contact only', 'ask') else 'How to give' if status == 'offline only' else 'Donate'
    return {
        'name': name,
        'what': short(o['what']) if o else extra.get(name, {}).get('what', ''),
        'impact': label, 'detail': detail, 'sort': sort,
        'tax': deductible(o, h or {}),
        'link': don.get('link') or src.get('link'), 'action': action,
        'note': NOTES.get(name, ''),
    }


# ---- atlas ----
listed = {}
for state, groups in d['state_housing_groups']['states'].items():
    for g in groups:
        listed.setdefault(g['name'], []).append((state, g))

atlas = {}
for name, rows in listed.items():
    states = [s for s, _ in rows]
    home = HOME.get(name, states[0])
    h = dict(rows)[home] if home in states else rows[0][1]
    city = h.get('city') or h.get('covers') or extra.get(name, {}).get('city', '')
    scope = 'state' if h.get('scope') == 'statewide' else 'local'
    also = [s for s in states if s != home]
    if name == 'Sightline Institute':
        also = ['Oregon']
    atlas[name] = dict(record(name, h), state=home, also=also, scope=scope, city=city)

for name, o in orgs.items():
    if name in atlas or name in CHAPTERS:
        continue
    if name in ATLAS:
        state, scope, city = ATLAS[name]
        atlas[name] = dict(record(name), state=state, also=[], scope='state' if scope == 'statewide' else 'local', city=city)
    elif o['area'] == 'State policy':
        atlas[name] = dict(record(name), state=o['state'], also=[], scope='state', city='')

for r in atlas.values():
    if r['scope'] == 'local':
        e = extra.get(r['name'], {})
        ll = (e['lat'], e['lon']) if e.get('lat') is not None else CITIES.get(r['city'])
        if not ll:
            raise SystemExit(f"No location for local group: {r['name']} ({r['city']})")
        r['lat'], r['lon'] = ll

# ---- cause for each atlas group, using the national categories ----
TRANSIT = {'TransitMatters', 'Seamless Bay Area', 'Transportation Choices Coalition', 'Streets For All',
           'Circulate San Diego', 'Effective Transit Alliance New York'}
ATLAS_AREA = {'State policy': 'State fiscal policy', 'California state capacity and transit': 'State capacity',
              'Abundance and state capacity': 'State capacity'}
for name, r in atlas.items():
    area = orgs[name]['area'] if name in orgs else 'State and city housing groups'
    transit = name in TRANSIT or any(h.get('focus') == 'transit' for _, h in listed.get(name, []))
    r['cat'] = 'Transit and construction costs' if transit else ATLAS_AREA.get(area) or BY_NAME.get(name) or BY_AREA[area]

# ---- national ----
national = []
for name, o in orgs.items():
    if name in atlas or name in CHAPTERS:
        continue
    cat = BY_NAME.get(name) or BY_AREA.get(o['area'])
    if not cat:
        raise SystemExit(f"Uncategorised: {name} ({o['area']})")
    national.append(dict(record(name), cat=cat))

# "Abundance in California": the state's housing, building and state-capacity groups,
# shown as one panel on the national page. They stay on the atlas as well.
ABUNDANCE = {'YIMBY and land value tax', 'Transit and construction costs', 'State capacity'}
california = sorted((r for r in atlas.values() if r['state'] == 'California' and r['cat'] in ABUNDANCE),
                    key=lambda r: (r['name'] != 'California YIMBY', r['scope'] != 'state', -r['sort']))

# National groups also shown in the California panel, listed with the statewide ones.
ALSO_CALIFORNIA = ['Pacific Legal Foundation']
extra_ca = [dict(n, scope='state') for n in national if n['name'] in ALSO_CALIFORNIA]
assert len(extra_ca) == len(ALSO_CALIFORNIA)
california = sorted(california + extra_ca, key=lambda r: (r['name'] != 'California YIMBY', r['scope'] != 'state', -r['sort']))

# Groups that work in more than one area are listed under each. Based on their write-ups in orgs.json.
ALSO_UNDER = {
    'Taxpayers for Common Sense': ['Fiscal sustainability'],
    'Who Decides': ['Electing swing-district Democrats'],            # Alex Bores's group, added by the list owner
    'Public First Action': ['Electing swing-district Democrats'],    # added by the list owner; its network backs both parties
    'Niskanen Center': ['YIMBY and land value tax', 'Clean energy abundance'],
    'Institute for Progress': ['Clean energy abundance', 'AI policy', 'Accelerating science'],
    'Federation of American Scientists': ['AI policy', 'Accelerating science'],
    'Bipartisan Policy Center': ['YIMBY and land value tax', 'Clean energy abundance', 'Electoral reform'],
    'Third Way': ['Clean energy abundance'],
    'Abundance Institute': ['Clean energy abundance', 'AI policy'],
    'Economic Innovation Group': ['YIMBY and land value tax'],
    'Progressive Policy Institute (PPI)': ['Clean energy abundance'],
    'Employ America': ['Clean energy abundance'],
    'Center for Public Enterprise': ['YIMBY and land value tax', 'Clean energy abundance'],
    'Pacific Legal Foundation': ['YIMBY and land value tax'],
    'Coefficient Giving multi-donor funds': ['YIMBY and land value tax', 'Accelerating science', 'Global health and direct aid'],
    'Horizon Institute for Public Service': ['Abundance and state capacity'],
    'Terner Labs': ['YIMBY and land value tax'],
    'Center for Building in North America': ['YIMBY and land value tax'],
    '1Day Sooner': ['Health reform'],
    'Habitat for Humanity International': ['YIMBY and land value tax'],
}
missing_also = set(ALSO_UNDER) - {n['name'] for n in national}
assert not missing_also, missing_also
national += [dict(n, cat=cat) for n in list(national) for cat in ALSO_UNDER.get(n['name'], [])]

# Default order on the national page: influence, ranked by judgment in clout.json.
CLOUT = json.load(open('clout.json', encoding='utf-8'))


def by_clout(records, cat):
    order = CLOUT[cat]
    unranked = [r['name'] for r in records if r['name'] not in order]
    if unranked:
        print(f'NOT RANKED in clout.json under {cat}: {unranked}')
    return sorted(records, key=lambda r: order.index(r['name']) if r['name'] in order else len(order))


missing = [r['name'] for r in list(atlas.values()) + national if not (r['what'] and r['link'] and r['impact'])]
data = {
    'checked': d['checked_on'],
    'categories': [c for c in CATEGORIES if any(n['cat'] == c for n in national)],
    'california': by_clout(california, 'Abundance in California'),
    # most groups first
    'atlasCategories': [c for c, _ in Counter(r['cat'] for r in atlas.values()).most_common()],
    'atlas': sorted(atlas.values(), key=lambda r: -r['sort']),
    'national': [r for c in CATEGORIES for r in by_clout([n for n in national if n['cat'] == c], c)],
}
with open('data.js', 'w', encoding='utf-8') as f:
    f.write('window.DATA = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n')

st = sum(r['scope'] == 'state' for r in atlas.values())
print(Counter(r['cat'] for r in atlas.values()))
print(f"atlas {len(atlas)} ({st} statewide, {len(atlas) - st} local) | national {len(national)} | incomplete: {missing}")
