"""Transforme l'extraction du CRM Digiforma en fichier d'import DA-Format.

Usage : python3 -I normalize_crm.py crm.json actions.json programmes.json sortie.json
  crm.json      : {"cards": [...], "data": {id: {head, contacts, total, module, ...}}}
  actions.json  : {id: [{t: [...], c: commentaire, ti: titre, lr: motif de perte}]}
  programmes.json : liste des titres de programmes connus (pour rattacher l'opportunité), ou -
"""
import json, re, sys, datetime as dt

crm = json.load(open(sys.argv[1]))
acts = json.load(open(sys.argv[2]))
programs = json.load(open(sys.argv[3])) if sys.argv[3] != '-' else []

COLUMNS = ['Devis envoyés', 'Echange en cours', 'Validation en cours', 'Validé', 'En formation', 'Facturation',
           'En attente de règlement', 'Archivé', 'Froid', 'Perdu', 'Devis à envoyer']
STAGE = {0: 'PROPOSAL', 1: 'NEGOTIATION', 2: 'NEGOTIATION', 3: 'WON', 4: 'WON', 5: 'WON', 6: 'WON',
         7: None, 8: 'LEAD', 9: 'LOST', 10: 'QUALIFIED'}
EMAIL = re.compile(r"[\w.+'-]+@[\w-]+(?:\.[\w-]+)+")
MONTHS = {m: i + 1 for i, m in enumerate(['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
                                          'septembre', 'octobre', 'novembre', 'décembre'])}

def fr_date(s):
    m = re.match(r'(\d\d)/(\d\d)/(\d{4})$', s or '')
    return f'{m.group(3)}-{m.group(2)}-{m.group(1)}' if m else None

def norm(s):
    import unicodedata
    s = unicodedata.normalize('NFD', s or '')
    return ' '.join(''.join(c for c in s if unicodedata.category(c) != 'Mn').upper().split())

prog_index = sorted(((norm(p), p) for p in programs), key=lambda x: -len(x[0]))

def match_program(module_name):
    """Rattache au programme dont le titre commence par le nom du module (année comprise)."""
    nn = norm(re.sub(r'^Formation\s+', '', module_name or '', flags=re.I))
    if len(nn) < 12:
        return None
    hits = [p for k, p in prog_index if k.startswith(nn) or norm(re.sub(r'^Formation\s+', '', p, flags=re.I)).startswith(nn)]
    return hits[0] if len(hits) == 1 else None

def contact(block):
    """Premier contact : nom, e-mail, téléphone."""
    block = (block or '').replace('Envoyer un email', '|').replace("Modifier la fiche apprenant", '|')
    first = block.split('|')[0]
    em = EMAIL.search(first)
    tel = re.search(r'Téléphone\s+([+\d][\d .]{7,}\d)', first)
    name = re.split(r'\s+E-mail|\s+Téléphone', first)[0]
    name = re.sub(r'^(Contact [^A-Z]*?(?:formation|facturation|principal|représentant légal\.*|signataire)\s*)+', '', name).strip()
    if name.startswith('Aucun contact'):
        name = ''
    return (name or None), (em.group(0) if em else None), (tel.group(1).strip() if tel else None)

out = []
for c in crm['cards']:
    cid = str(c['id'])
    o = crm['data'].get(cid, {})
    st = c.get('pipeline_state')
    stage = STAGE.get(st) or ('LOST' if c.get('crm_status') in ('lost', 'cancelled') else 'WON')
    if c.get('crm_status') in ('lost', 'cancelled') and stage not in ('LOST',):
        stage = 'LOST' if st in (7, 9) else stage
    name, email, phone = contact(o.get('contacts'))
    notes, lost_reason, created = [], None, None
    for a in acts.get(cid, []):
        t = [x for x in a.get('t', []) if x]
        if len(t) < 3:
            continue
        initials, date, author, rest = t[0], fr_date(t[1]), t[2], t[3:]
        if len(rest) == 3 and "de l'étape à l'étape" in rest[0]:
            body = rest[0].replace("de l'étape à l'étape", f"de l'étape « {rest[1]} » à l'étape « {rest[2]} »")
        elif len(rest) == 3 and rest[0].endswith(' de à'):
            body = rest[0][:-5] + f" de « {rest[1]} » à « {rest[2]} »"
        else:
            body = ' '.join(rest)
        body = re.sub(r"^Ajout d'une note$", 'Note', body)
        if a.get('ti'):
            body = a['ti'] + (' : ' + body if body else '')
        if a.get('lr'):
            body += f" (motif de perte : {a['lr']})"
            lost_reason = lost_reason or a['lr']
        if a.get('c'):
            body += '\n' + a['c'].strip()
        if 'Création de' in body and date:
            created = date if not created or date < created else created
        notes.append(dict(body=body.strip() or 'Action', authorName=author or None, createdAt=date))
    if not created:
        dates = [n['createdAt'] for n in notes if n['createdAt']]
        created = min(dates) if dates else None
    col = COLUMNS[st] if isinstance(st, int) and st < len(COLUMNS) else str(st)
    info = [f"Étape Digiforma : {col}" + (" (archivée)" if c.get('archived') else ''),
            f"Statut client : {c.get('crm_status_label') or c.get('crm_status')}"]
    if c.get('funding'): info.append('Financement : ' + c['funding'])
    if c.get('subuser_name'): info.append('Commercial : ' + c['subuser_name'])
    m = re.search(r'Date de clôture (\d{1,2}) (\w+) (\d{4})', o.get('head', ''))
    if m and m.group(2) in MONTHS:
        info.append(f"Date de clôture : {m.group(1)} {m.group(2)} {m.group(3)}")
    if c.get('place_city'): info.append('Lieu : ' + c['place_city'])
    out.append(dict(
        digiformaId=cid, source=f'Digiforma #{cid}', title=c.get('training_session_name') or c.get('name'),
        stage=stage, companyName=c['name'] if c.get('entity_type') == 'company' else None,
        contactName=name or (c['name'] if c.get('entity_type') == 'trainee' else None), email=email, phone=phone,
        learnersCount=c.get('trainees_count'), amount=c.get('price') if c.get('price') is not None else (float(o['total']) if o.get('total') else None),
        expectedAt=fr_date(c.get('start_date')), programTitle=match_program((o.get('module') or [None, None])[1]),
        lostReason=lost_reason if stage == 'LOST' else None, createdAt=created,
        message='\n'.join(info), notes=notes))

json.dump(dict(source='digiforma-crm', opportunities=out), open(sys.argv[4], 'w'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(out), 'opportunités', Counter(o['stage'] for o in out), sum(len(o['notes']) for o in out), 'notes')
print('avec programme', sum(1 for o in out if o['programTitle']), '| avec e-mail', sum(1 for o in out if o['email']),
      '| entreprises', len({o['companyName'] for o in out if o['companyName']}))
