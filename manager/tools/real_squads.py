"""Construit src/real.json à partir du jeu de données public transfermarkt-datasets
(https://github.com/dcaribou/transfermarkt-datasets, licence CC0).

Usage : python3 -I tools/real_squads.py <dossier contenant players.csv et clubs.csv>

Pour chaque club du jeu, on garde jusqu'à 25 joueurs de l'effectif 2025/26 (les plus
chers d'abord, avec au moins 2 gardiens). La note et le potentiel sont calculés dans le jeu
à partir de la valeur marchande et de l'âge (voir src/gen.js).
"""
import csv, json, sys, os, collections

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'real.json')

# Clubs du jeu (clé `LG:SHORT`) → identifiant Transfermarkt
TM = {
  'ENG1': {'ARS': 11, 'AVL': 405, 'BOU': 989, 'BRE': 1148, 'BHA': 1237, 'BUR': 1132, 'CHE': 631, 'CRY': 873, 'EVE': 29, 'FUL': 931,
           'LEE': 399, 'LIV': 31, 'MCI': 281, 'MUN': 985, 'NEW': 762, 'NFO': 703, 'SUN': 289, 'TOT': 148, 'WHU': 379, 'WOL': 543},
  'FRA1': {'ANG': 1420, 'AUX': 290, 'BRS': 3911, 'HAV': 738, 'LEN': 826, 'LIL': 1082, 'LOR': 1158, 'LYO': 1041, 'MAR': 244, 'MET': 347,
           'MON': 162, 'NAN': 995, 'NIC': 417, 'PFC': 10004, 'PSG': 583, 'REN': 273, 'STR': 667, 'TOU': 415},
  'ESP1': {'ALA': 1108, 'ATH': 621, 'ATM': 13, 'BAR': 131, 'CEL': 940, 'ELC': 1531, 'ESP': 714, 'GET': 3709, 'GIR': 12321, 'LEV': 3368,
           'MLL': 237, 'OSA': 331, 'RAY': 367, 'BET': 150, 'RMA': 418, 'OVI': 2497, 'RSO': 681, 'SEV': 368, 'VAL': 1049, 'VIL': 1050},
  'ITA1': {'ATA': 800, 'BOL': 1025, 'CAG': 1390, 'COM': 1047, 'CRE': 2239, 'FIO': 430, 'GEN': 252, 'VER': 276, 'INT': 46, 'JUV': 506,
           'LAZ': 398, 'LEC': 1005, 'MIL': 5, 'NAP': 6195, 'PAR': 130, 'PIS': 4172, 'ROM': 12, 'SAS': 6574, 'TOR': 416, 'UDI': 410},
  'GER1': {'FCA': 167, 'B04': 15, 'FCB': 27, 'BVB': 16, 'BMG': 18, 'SGE': 24, 'SCF': 60, 'HSV': 41, 'FCH': 2036, 'TSG': 533,
           'KOE': 3, 'M05': 39, 'RBL': 23826, 'STP': 35, 'VFB': 79, 'FCU': 89, 'SVW': 86, 'WOB': 82},
  'POR1': {'SCP': 336, 'POR': 720, 'SLB': 294, 'SCB': 1075, 'VSC': 2420, 'FAM': 3329},
  'NED1': {'PSV': 383, 'FEY': 234, 'AJA': 610, 'AZA': 1090, 'TWE': 317, 'UTR': 200},
  'BEL1': {'CLB': 2282, 'USG': 3948, 'GNK': 1184, 'AND': 58},
  'TUR1': {'GAL': 141, 'FEN': 36, 'BJK': 114, 'TRA': 449},
  'SCO1': {'CLT': 371, 'RAN': 124},
  'BRA1': {'SEP': 1023, 'FLA': 614, 'CRU': 609, 'COR': 199, 'BOT': 537, 'FLU': 2462},
  'ARG1': {'RIV': 209, 'BJR': 189, 'RCA': 1444},
  'KSA1': {'HIL': 1114, 'NSR': 18544, 'AHL': 18487, 'ITT': 8023, 'QAD': 26069},
  'EUR1': {'RBS': 409, 'OLY': 683},
}

POS = {'Goalkeeper': 'GB', 'Centre-Back': 'DC', 'Right-Back': 'DD', 'Left-Back': 'DG', 'Defensive Midfield': 'MDC',
       'Central Midfield': 'MC', 'Attacking Midfield': 'MOC', 'Left Winger': 'AG', 'Right Winger': 'AD',
       'Left Midfield': 'AG', 'Right Midfield': 'AD', 'Centre-Forward': 'BU', 'Second Striker': 'BU'}
POS_FALLBACK = {'Goalkeeper': 'GB', 'Defender': 'DC', 'Midfield': 'MC', 'Attack': 'BU'}

NAT = {
  'Argentina': 'ARG', 'Brazil': 'BRA', 'Spain': 'ESP', 'Japan': 'JPN', 'Colombia': 'COL', 'France': 'FRA', 'Serbia': 'SRB',
  'Ukraine': 'UKR', 'Netherlands': 'NED', 'Mexico': 'MEX', 'Türkiye': 'TUR', 'England': 'ENG', 'United States': 'USA',
  'Korea, South': 'KOR', 'Germany': 'GER', 'Romania': 'ROU', 'Sweden': 'SWE', 'Czech Republic': 'CZE', 'Portugal': 'POR',
  'Denmark': 'DEN', 'Norway': 'NOR', 'Poland': 'POL', 'Saudi Arabia': 'KSA', 'Croatia': 'CRO', 'Russia': 'RUS', 'Italy': 'ITA',
  'Belgium': 'BEL', 'Australia': 'AUS', 'Greece': 'GRE', 'Switzerland': 'SUI', 'Austria': 'AUT', 'Nigeria': 'NGA',
  'Scotland': 'SCO', 'Uruguay': 'URU', 'Morocco': 'MAR', 'Senegal': 'SEN', 'Ghana': 'GHA', "Cote d'Ivoire": 'CIV',
  'Bosnia-Herzegovina': 'BIH', 'Algeria': 'ALG', 'Slovakia': 'SVK', 'Canada': 'CAN', 'New Zealand': 'NZL', 'Chile': 'CHI',
  'Venezuela': 'VEN', 'Slovenia': 'SVN', 'South Africa': 'RSA', 'DR Congo': 'COD', 'Paraguay': 'PAR', 'Kosovo': 'KOS',
  'Jamaica': 'JAM', 'Peru': 'PER', 'Cameroon': 'CMR', 'Albania': 'ALB', 'Ireland': 'IRL', 'Tunisia': 'TUN', 'Mali': 'MLI',
  'Ecuador': 'ECU', 'Georgia': 'GEO', 'Montenegro': 'MNE', 'Cape Verde': 'CPV', 'Iceland': 'ISL', 'Egypt': 'EGY',
  'Bulgaria': 'BUL', 'Finland': 'FIN', 'Hungary': 'HUN', 'Israel': 'ISR', 'Wales': 'WAL', 'Uganda': 'UGA', 'Panama': 'PAN',
  'Iraq': 'IRQ', 'Comoros': 'COM', 'Belarus': 'BLR', 'Costa Rica': 'CRC', 'North Macedonia': 'MKD', 'Bolivia': 'BOL',
  'Northern Ireland': 'NIR', 'Qatar': 'QAT', 'Honduras': 'HON', 'Armenia': 'ARM', 'Lithuania': 'LTU', 'The Gambia': 'GAM',
  'Guinea': 'GUI', 'Moldova': 'MDA', 'Kazakhstan': 'KAZ', 'Uzbekistan': 'UZB', 'Iran': 'IRN', 'Haiti': 'HAI',
  'Angola': 'ANG', 'Estonia': 'EST', 'Latvia': 'LVA', 'Luxembourg': 'LUX', 'Curacao': 'CUW', 'Suriname': 'SUR',
  'Burkina Faso': 'BFA', 'Guinea-Bissau': 'GNB', 'Congo': 'CGO', 'Togo': 'TOG', 'Mauritania': 'MTN', 'Gabon': 'GAB',
  'Equatorial Guinea': 'EQG', 'Guadeloupe': 'GLP', 'Madagascar': 'MAD', 'Benin': 'BEN', 'Zambia': 'ZAM', 'Zimbabwe': 'ZIM',
  'Martinique': 'MTQ', 'Mozambique': 'MOZ', 'Central African Republic': 'CTA', 'Kenya': 'KEN', 'Liberia': 'LBR',
  'Sierra Leone': 'SLE', 'Cyprus': 'CYP', 'Malta': 'MLT', 'China': 'CHN', 'Syria': 'SYR', 'Libya': 'LBY', 'Jordan': 'JOR',
  'United Arab Emirates': 'UAE', 'Oman': 'OMA', 'Azerbaijan': 'AZE', 'Trinidad and Tobago': 'TRI', 'Burundi': 'BDI',
  'Rwanda': 'RWA', 'Niger': 'NIG', 'Tanzania': 'TAN', 'Palestine': 'PLE', 'French Guiana': 'GUF', 'Cuba': 'CUB',
}

clubs = {r['club_id']: r for r in csv.DictReader(open(os.path.join(SRC, 'clubs.csv'), encoding='utf-8'))}
by_club = collections.defaultdict(list)
for p in csv.DictReader(open(os.path.join(SRC, 'players.csv'), encoding='utf-8')):
  if p['last_season'] != '2025' or not p['market_value_in_eur'] or not p['date_of_birth']:
    continue
  by_club[int(p['current_club_id'])].append(p)

def row(p):
  pos = POS.get(p['sub_position']) or POS_FALLBACK.get(p['position'], 'MC')
  fn, ln = p['first_name'].strip(), p['last_name'].strip()
  if not ln:
    fn, ln = '', (fn or p['name'].strip())
  dob = p['date_of_birth'][:10].replace('-', '')
  until = (p['contract_expiration_date'] or '')[:4]
  foot = {'right': 'D', 'left': 'G', 'both': 'A'}.get(p['foot'], '')
  return [fn, ln, int(dob), pos, NAT.get(p['country_of_citizenship'], (p['country_of_citizenship'] or 'INT')[:3].upper()),
          int(p['market_value_in_eur']), int(until) if until else 0, foot]

out = {}
missing = []
for lg, m in TM.items():
  for short, tmid in m.items():
    pl = sorted(by_club.get(tmid, []), key=lambda p: -int(p['market_value_in_eur']))
    if len(pl) < 16:
      missing.append((lg, short, len(pl)))
    gks = [p for p in pl if p['position'] == 'Goalkeeper']
    outf = [p for p in pl if p['position'] != 'Goalkeeper']
    keep = gks[:3] + outf[:22]
    if len(gks) < 2:
      keep = gks + outf[:25 - len(gks)]
    keep.sort(key=lambda p: -int(p['market_value_in_eur']))
    out[f'{lg}:{short}'] = [row(p) for p in keep]

json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
n = sum(len(v) for v in out.values())
print(f'{len(out)} clubs, {n} joueurs → {OUT} ({os.path.getsize(OUT) // 1024} Ko)')
if missing:
  print('effectifs courts :', missing)
