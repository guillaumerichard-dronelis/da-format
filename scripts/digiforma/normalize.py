"""Transforme l'export Digiforma (pages + détails) en fichier d'import DA-Format.

Usage : python3 -I normalize.py export.json details.json sortie.json
"""
import json, re, sys, datetime as dt

raw = json.load(open(sys.argv[1]))
det = json.load(open(sys.argv[2])) if sys.argv[2] != '-' else {}
TODAY = dt.date.today().isoformat()
EMAIL = re.compile(r"[\w.+'-]+@[\w-]+(?:\.[\w-]+)+")

def split_name(full):
    """« DUPONT Jean-Pierre » -> (Jean-Pierre, DUPONT)."""
    toks = full.split()
    last = [t for t in toks if t.upper() == t and re.search(r'[A-ZÀ-Ý]', t)]
    if last and len(last) < len(toks):
        n = 0
        while n < len(toks) and toks[n].upper() == toks[n]:
            n += 1
        if n:
            return ' '.join(toks[n:]), ' '.join(toks[:n])
    if len(toks) > 1:
        return ' '.join(toks[1:]), toks[0]
    return '', full

HEADINGS = ['Modalité', 'Durée', 'Profil des apprenants', 'Prérequis', 'Objectifs pédagogiques',
            'Contenu de la formation (progression pédagogique)', "Suivi de l’exécution et évaluation des résultats",
            'Ressources techniques et pédagogiques', 'Qualité et satisfaction', 'Accessibilité', "Délai d'accès",
            "Description de l'équipe pédagogique", 'Blocs pédagogiques']

def parse_program(text):
    lines = text.split('\n')
    try:
        i = lines.index('Modalité')
    except ValueError:
        return None
    title = lines[i - 1]
    sec, cur = {}, None
    for l in lines[i:]:
        if l in HEADINGS:
            cur = l
            if l == 'Blocs pédagogiques':
                break
            sec[cur] = []
        elif cur:
            sec[cur].append(l)
    dur = ' '.join(sec.get('Durée', []))
    h = re.search(r'([\d.]+) heures', dur)
    d = re.search(r'\(([\d.]+) jours?\)', dur)
    desc = sec.get('Durée', [])[1:]
    j = lambda k: '\n'.join(sec.get(k, [])).strip() or None
    teaching = '\n'.join(filter(None, ['Modalité : ' + ' '.join(sec.get('Modalité', [])), '\n'.join(desc),
                                        j('Ressources techniques et pédagogiques'), j("Description de l'équipe pédagogique")]))
    return dict(title=title, durationHours=float(h.group(1)) if h else 0, durationDays=float(d.group(1)) if d else None,
                targetAudience=j('Profil des apprenants'), prerequisites=j('Prérequis'), objectives=j('Objectifs pédagogiques'),
                content=j('Contenu de la formation (progression pédagogique)'), teachingMethods=teaching or None,
                evaluationMethods=j("Suivi de l’exécution et évaluation des résultats"), accessibility=j('Accessibilité'),
                accessDelay=j("Délai d'accès"), isRemote='Distanciel' in ' '.join(sec.get('Modalité', [])))

def funder_type(name):
    n = name.upper()
    if 'CPF' in n or 'CAISSE DES DEPOTS' in n: return 'CPF'
    if 'FRANCE TRAVAIL' in n or 'POLE EMPLOI' in n or 'PÔLE EMPLOI' in n: return 'FRANCE_TRAVAIL'
    if 'REGION' in n or 'RÉGION' in n: return 'REGION'
    if re.search(r'OPCO|AKTO|ATLAS|CONSTRUCTYS|OCAPIAT|AFDAS|UNIFORMATION|FAFIEC|AGEFICE|FIFPL|FAF', n): return 'OPCO'
    return 'OTHER'

def _first(enr):
    seen = {}
    for e in enr:
        seen.setdefault(e['learnerKey'], e)
    return seen.values()

programs, rooms, trainers, companies, funders, learners, sessions = {}, {}, {}, {}, {}, {}, []
warnings = []

NAME2EMAIL = {}
for _v in det.values():
    for _c in _v.get('c', []):
        for _n, _e in _c[3]:
            if _e: NAME2EMAIL.setdefault(' '.join(_n.upper().split()), _e.lower())

def learner_key(name, email):
    return (email or '').lower() or NAME2EMAIL.get(' '.join(name.upper().split())) or 'nom:' + ' '.join(name.upper().split())

for s in raw['sessions']:
    sid = s['id']; P = s['pages']; f = (P.get('edit') or {}).get('fields') or {}
    D = det.get(sid, {})
    name = f.get('training_session[name]') or ''
    prog = parse_program((P.get('program') or {}).get('text', ''))
    if not prog:
        prog = dict(title=name or 'Formation importée', durationHours=0)
        warnings.append(f'{sid} : programme introuvable, créé sous le nom de la session')
    pkey = prog['title']
    programs.setdefault(pkey, prog)

    # Lieu
    room = f.get('training_session[room_id]') if f.get('training_session[use_room]') == 'true' else None
    remote = f.get('training_session[remote]') == 'true'
    if room:
        nm, _, addr = room.partition(' - ')
        rooms.setdefault(room, dict(name=nm.strip(), address=addr.strip() or None))
    else:
        dtext = (P.get('dates') or {}).get('text', '')
        m = re.search(r'Lieu de formation\n(.+?)\n(.+?)\nModifier le lieu', dtext)
        room_free = (m.group(1) + ' - ' + m.group(2)) if m else None

    # Créneaux
    slots = []
    for d in D.get('d', []):
        if d[0] and d[1] and d[2]:
            slots.append(dict(startsAt=f'{d[0]}T{d[1]}:00', endsAt=f'{d[0]}T{d[2]}:00'))
    slots.sort(key=lambda x: x['startsAt'])
    dtext = (P.get('dates') or {}).get('text', '')
    start = slots[0]['startsAt'][:10] if slots else None
    end = slots[-1]['endsAt'][:10] if slots else None
    if not start:
        warnings.append(f'{sid} : aucune date')

    # Prix
    price, mode = None, None
    for k in D.get('k', []):
        if k[0] == 'training' and k[2] is not None:
            price = (price or 0) + float(k[2]); mode = k[3]

    # Intervenants
    tkeys = []
    for nm_, ext in re.findall(r'^(?:Ajouter un intervenant\s+)?([A-ZÀ-Ý][A-ZÀ-Ý\'’ -]+ [A-ZÀ-Ýa-zà-ÿ][^\n]*?)\s{2,}(Externe|Interne|Salarié)\s*$',
                               (P.get('instructors') or {}).get('text', ''), re.M):
        nm_ = nm_.strip(); fn, ln = split_name(nm_)
        trainers.setdefault(nm_, dict(firstName=fn, lastName=ln, isSubcontractor=ext == 'Externe'))
        tkeys.append(nm_)

    # Clients et apprenants
    enr = []; cust_companies = []
    for kind, cid, head, trs in D.get('c', []):
        head = head.strip()
        fund = None
        m = re.match(r'^(.*?)\s*(?:en subrogation|sans subrogation)?\s*(Entreprise|Particulier|Indépendant)\s+(.+)$', head)
        if m and m.group(1):
            fund = re.sub(r'\s*(en|sans) subrogation$', '', m.group(1)).strip()
            kind = m.group(2)[0]; head = m.group(3)
        elif m:
            kind = m.group(2)[0]; head = m.group(3)
        head = re.sub(r'\s+Signature électronique.*$', '', head).strip()
        fkey = None
        if fund:
            for part in [p.strip() for p in fund.split(',') if p.strip()][:1]:
                fkey = fund
                funders.setdefault(fkey, dict(name=fund, type=funder_type(fund)))
        if kind == 'E':
            ckey = cid or head
            companies.setdefault(ckey, dict(name=head))
            cust_companies.append(ckey)
            for tn, em in trs:
                fn, ln = split_name(tn)
                lk = learner_key(tn, em)
                learners.setdefault(lk, dict(firstName=fn, lastName=ln, email=(em or None), companyKey=ckey))
                enr.append(dict(learnerKey=lk, companyKey=ckey, funderKey=fkey,
                                priceExclTax=price if mode == 'per_trainee' else None))
        else:
            # Particulier / indépendant : le client est l'apprenant
            people = trs or [[head, None]]
            for tn, em in people:
                fn, ln = split_name(tn)
                lk = learner_key(tn, em)
                learners.setdefault(lk, dict(firstName=fn, lastName=ln, email=(em or (lk if '@' in lk else None)), companyKey=None))
                enr.append(dict(learnerKey=lk, companyKey=None, funderKey=fkey, priceExclTax=price))

    if s['status'] == 'archived' or (end and end < TODAY):
        status = 'DONE'
    elif 'en cours de planification' in dtext:
        status = 'DRAFT'
    elif start and start <= TODAY:
        status = 'IN_PROGRESS'
    else:
        status = 'PLANNED'
    uniq = list(dict.fromkeys(cust_companies))
    sessions.append(dict(
        digiformaId=sid, reference=f.get('training_session[code]') or ('DIGIFORMA-' + sid), name=name,
        programKey=pkey, status=status, type='INTRA' if len(uniq) == 1 and len(D.get('c', [])) == 1 else 'INTER',
        companyKey=uniq[0] if len(uniq) == 1 and len(D.get('c', [])) == 1 else None,
        roomKey=room, location=room or (None if remote else room_free) or ('À distance' if remote else None),
        isRemote=remote, priceExclTax=price, startDate=start, endDate=end, slots=slots,
        trainerKeys=list(dict.fromkeys(tkeys)), enrollments=list(_first(enr))))

out = dict(source='digiforma', exportedAt=raw.get('exported_at'), programs=programs, rooms=rooms, trainers=trainers,
           companies=companies, funders=funders, learners=learners, sessions=sessions)
json.dump(out, open(sys.argv[3], 'w'), ensure_ascii=False, indent=1)
print(f"{len(sessions)} sessions, {len(programs)} programmes, {len(rooms)} lieux, {len(trainers)} intervenants, "
      f"{len(companies)} entreprises, {len(funders)} financeurs, {len(learners)} apprenants, "
      f"{sum(len(s['enrollments']) for s in sessions)} inscriptions, {sum(len(s['slots']) for s in sessions)} créneaux")
from collections import Counter
print(Counter(s['status'] for s in sessions))
for w in warnings[:20]: print('!', w)
print(len(warnings), 'avertissements')
