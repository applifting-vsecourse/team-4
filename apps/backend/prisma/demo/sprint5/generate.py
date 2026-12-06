#!/usr/bin/env python3
"""Build Sprint Review 5 create, photo, verification and explicit reset SQL.

Output is generated outside the repository. create.sql preserves the existing
set; reset.sql explicitly restores only the four fixture events and their data.
"""

import argparse
import base64
import hashlib
import json
import uuid
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from reset_sql import build_reset_sql

ROOT = Path(__file__).resolve().parent
NS = uuid.UUID("a5c10500-2026-7000-8000-000000000005")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", nargs="?", default=str(Path.home()/".codex/artifacts/akcio-sprint-review-5"))
parser.add_argument("--local-database", help="Exact local database name; used only by the local runner")
parser.add_argument("--local-user", help="Exact local database role; required with --local-database")
args = parser.parse_args()
if bool(args.local_database) != bool(args.local_user):
    parser.error("--local-database and --local-user must be supplied together")
if args.local_database == "team_4":
    parser.error("The shared stage database cannot be a local target")
target_database = args.local_database or "team_4"
target_user = args.local_user or "team_4"
OUT = Path(args.output)
OUT.mkdir(parents=True, exist_ok=True)


def ident(key):
    return str(uuid.uuid5(NS, key))


def sql(value):
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, (list, dict)):
        return sql(json.dumps(value, ensure_ascii=False)) + "::jsonb"
    return "'" + str(value).replace("'", "''") + "'"


statements = []


def insert(table, row):
    columns = ",".join('"' + k + '"' for k in row)
    values = ",".join("v_owner" if v == "$owner" else sql(v) for v in row.values())
    statements.append(f'INSERT INTO "{table}" ({columns}) VALUES ({values});')


now = datetime(2026, 12, 5, 12, tzinfo=timezone.utc)
stamp = now.isoformat()
orgs = [
    ("lipa", "Spolek Lípa"),
    ("sever", "Horský klub Sever"),
    ("les", "Lesní dobrovolníci"),
]
if args.local_database:
    # Sprint 4 uses the same organizer and a unique owner/name pair for Lípa.
    # Keep both sets without renaming or reusing its organization.
    orgs = [(key, name + " (Sprint 5)") for key, name in orgs]
for key, name in orgs:
    insert("organization", dict(id=ident("org/" + key), name=name, ownerId="$owner", updatedAt=stamp))
    insert("organization_member", dict(organizationId=ident("org/" + key), userId="$owner", role="owner"))

events = [
    dict(key="camp", org="lipa", public="s5-lipa-tabor", name="Tábor v Jizerkách", folder="tabor", location="Osada Jizerka, Kořenov, Jizerské hory", description="Týden letních prázdnin v Jizerských horách pro dospělé a mladé od 18 let. Čekají nás výlety na Bukovec a rašeliniště Jizerky, orientační hry, tvořivé dílny a večery u táboráku. Bydlíme v útulných chatkách v přírodě, k dispozici je společenská místnost a jídelna. Cena jednoho turnusu 4 500 Kč zahrnuje ubytování, plnou penzi a program. Společná doprava odjíždí v den příjezdu v 9:00 z Prahy od stanice Černý Most; místo v autobusu je v ceně. Vlastní příjezd je možný od 15:00, odjezd do 10:00. Vezměte pevné boty, pláštěnku, láhev na vodu a osobní léky. Jednotlivé turnusy lze spojit; při navazujícím pobytu není potřeba znovu cestovat.", conditions="Účast od 18 let. Přihláška čeká na potvrzení organizátorem; za čekající a náhradnické termíny zatím nic neplatíte. Cena potvrzeného turnusu je 4 500 Kč. Storno nejpozději 14 dní před začátkem bez poplatku, později vracíme polovinu ceny. Dietu a dopravu vyplňte v přihlášce. Před odjezdem dostanete organizační informace. Jde o fiktivní prezentační akci školního projektu; skutečné platby neposílejte.", status="open", paid=True),
    dict(key="course", org="lipa", public="s5-lipa-kurz", name="Kurz první pomoci", folder="kurz", location="Komunitní centrum Lípa, Liberec", description="Praktický jednodenní kurz s certifikovanými lektory. V malé skupině si vyzkoušíte resuscitaci, použití AED, ošetření krvácení a pomoc při úrazech v přírodě. Základní kurz je pro začátečníky; rozšířený kurz přidává nácvik modelových situací. Začínáme v 9:00, končíme v 17:00. Pomůcky, studijní materiály a drobné občerstvení jsou v ceně.", conditions="Účast od 16 let, předchozí znalosti nejsou potřeba. Pohodlné oblečení vhodné k praktickému nácviku. Storno do tří dnů před kurzem bez poplatku. Fiktivní školní demo; neposílejte skutečné platby.", status="open", paid=True),
    dict(key="trip", org="sever", public="s5-sever-snezka", name="Výstup na Sněžku", folder="snezka", location="Pec pod Sněžkou, Krkonoše", description="Společný horský výlet s průvodcem z Pece pod Sněžkou přes Růžohorky na nejvyšší českou horu. Trasu přizpůsobíme počasí a sněhovým podmínkám. Sraz v 8:00 u autobusového nádraží v Peci. Cena 450 Kč zahrnuje průvodce a společnou dopravu z Prahy, návrat přibližně v 19:00.", conditions="Dobrá fyzická kondice a vybavení do zimních hor: pevné boty, nesmeky, teplé vrstvy, čelovka a termoska. Při špatném počasí zvolíme bezpečnou náhradní trasu. Fiktivní prezentační akce školního projektu.", status="open", paid=True),
    dict(key="week", org="les", public="s5-les-tyden", name="Dobrovolnický týden v Kunratickém lese", folder="uklid", location="Hájovna Kunratice, Praha 4", description="Pomozte nám pečovat o Kunratický les. Společně uklidíme okolí potoka, obnovíme značení a připravíme stezky na zimu. Pracujeme denně od 9:00 do 14:00, sraz je u hájovny. Nářadí, rukavice a teplý oběd zajistíme. V odpoledním programu je procházka s lesníkem a společné posezení. Akce je zdarma.", conditions="Vhodné pro dobrovolníky od 18 let. Vezměte pevnou obuv a pracovní oblečení. Účast je potvrzená předem; přihlašování na právě probíhající týden je uzavřené. Všechny údaje v tomto školním demu jsou fiktivní.", status="closed", paid=False),
]
by_event = {e["key"]: e for e in events}
for e in events:
    insert("event", dict(id=ident("event/" + e["key"]), organizationId=ident("org/" + e["org"]), publicId=e["public"], name=e["name"], description=e["description"], location=e["location"], conditions=e["conditions"], status=e["status"], firstOpenedAt=(now-timedelta(days=55)).isoformat(), isPublished=True, bankAccountNumber="2001234567" if e["paid"] else None, bankCode="2010" if e["paid"] else None, paymentReminderDays=14 if e["paid"] else None, changeApprovalDays=230 if e["key"]=="camp" else 3, accommodationEvaluationMode="manual", isRoomProposalAutomatic=False, contactName="Marek Pořadatel", contactEmail="team4vse@seznam.cz", createdAt=(now-timedelta(days=60)).isoformat(), updatedAt=stamp))

terms = [
    ("c1", "camp", "Letní turnus I", "2027-07-10", "2027-07-16", 450000, 24),
    ("c2", "camp", "Letní turnus II", "2027-07-17", "2027-07-23", 450000, 12),
    ("c3", "camp", "Srpnové dobrodružství", "2027-07-31", "2027-08-06", 450000, 16),
    ("k1", "course", "Základy první pomoci", "2027-01-16", "2027-01-16", 65000, 16),
    ("k2", "course", "První pomoc v přírodě", "2027-02-13", "2027-02-13", 85000, 16),
    ("s1", "trip", "Podzimní výstup", "2026-11-22", "2026-11-22", 45000, 20),
    ("s2", "trip", "Zimní výstup", "2027-01-23", "2027-01-23", 45000, 20),
    ("w1", "week", "Adventní pomoc lesu", "2026-12-01", "2026-12-14", 0, 20),
]
by_term = {t[0]: t for t in terms}
for key, event, label, start, end, price, capacity in terms:
    insert("event_term", dict(id=ident("term/"+key), eventId=ident("event/"+event), label=label, startDate=start, endDate=end, priceMinor=price, updatedAt=stamp))

rooms = ["Chatka Buk", "Chatka Javor", "Chatka Smrk", "Chatka Borovice", "Chatka Modřín", "Chatka Jedle"]
for i, label in enumerate(rooms):
    insert("room", dict(id=ident(f"room/camp/{i}"), eventId=ident("event/camp"), label=label, updatedAt=stamp))
for term in terms[:3]:
    for i in range(len(rooms)):
        insert("room_term_availability", dict(roomId=ident(f"room/camp/{i}"), termId=ident("term/"+term[0]), eventId=ident("event/camp"), isAvailable=i < term[6]//4, baseBeds=4, extraBeds=0))
for key, event, label, start, end, price, capacity in terms[3:]:
    room_key = "room/"+event
    if key in ("k1", "s1", "w1"):
        insert("room", dict(id=ident(room_key), eventId=ident("event/"+event), label={"course":"Výuková skupina", "trip":"Skupina s průvodcem", "week":"Dobrovolnická základna"}[event], updatedAt=stamp))
    insert("room_term_availability", dict(roomId=ident(room_key), termId=ident("term/"+key), eventId=ident("event/"+event), isAvailable=True, baseBeds=capacity, extraBeds=0))

for q, label, options in [
    ("pace", "Jaké tempo výletů vám vyhovuje?", ["Pohodové procházky", "Celodenní túry", "Střídám podle programu"]),
    ("workshop", "Které večerní dílně dáváte přednost?", ["Fotografování přírody", "Hra na kytaru", "Tvoření ze dřeva"]),
]:
    insert("registration_question", dict(id=ident("question/"+q), eventId=ident("event/camp"), position=0 if q=="pace" else 1, label=label, isRequired=True, updatedAt=stamp))
    for i, label in enumerate(options):
        insert("registration_question_option", dict(id=ident(f"option/{q}/{i}"), questionId=ident("question/"+q), position=i, label=label))

people = [
    ("Adam", "Král"), ("David", "Horák"), ("Filip", "Veselý"), ("Eliška", "Novotná"), ("Tereza", "Malá"), ("Petr", "Svoboda"), ("Lukáš", "Černý"), ("Nina", "Dvořáková"), ("Barbora", "Malá"), ("Zuzana", "Nová"), ("Iva", "Benešová"), ("Hana", "Veselá"), ("Veronika", "Kučerová"), ("Jana", "Nováková"), ("Alena", "Procházková"), ("Ondřej", "Kučera"), ("Martin", "Beneš"), ("Klára", "Šťastná"), ("Jiří", "Navrátil"), ("Markéta", "Vaňková"), ("Štěpán", "Hájek"), ("Lenka", "Dušková"), ("Roman", "Sýkora"), ("Radka", "Malá"), ("Kateřina", "Dvořáková"), ("Eva", "Novotná"),
]
accounts = {}
registrations = []
placements = Counter()


def registration(event, person, statuses, paid):
    first, last = people[person-1]
    email = "team4vse@seznam.cz" if person==1 else f"sr5.p{person:02d}@example.com"
    account = ident(f"participant/{person}")
    if person not in accounts:
        # Existing participant identity and profile are never updated.
        statements.append(f'INSERT INTO participant_account (id,email,"firstName","lastName",phone) VALUES ({sql(account)},{sql(email)},{sql(first)},{sql(last)},{sql(f"+420601000{person:03d}")}) ON CONFLICT (email) DO NOTHING;')
        accounts[person] = email
    rid = ident(f"registration/{event}/{person}")
    ev = by_event[event]
    received = now-timedelta(days=42-(person*37//26), hours=person%5)
    due = sum(by_term[t][5] for t, s in statuses.items() if s=="confirmed")
    diets = [[], ["vegetarian"], ["vegan"], ["gluten_free"], ["lactose_free"], ["vegetarian", "lactose_free"], ["gluten_free", "lactose_free"]][(person-1)%7]
    insert("registration", dict(id=rid, organizationId=ident("org/"+ev["org"]), eventId=ident("event/"+event), participantAccountId=account, submissionKey=ident(f"submission/{event}/{person}"), payloadHash=hashlib.sha256(f"sr5/{event}/{person}".encode()).hexdigest(), variableSymbol=str(9500000000 + len(registrations)+1), firstName=first, lastName=last, email=email, phone=f"+420601000{person:03d}", gender="male" if person in (1,2,3,6,7,16,17,19,21,23) else "female", receivedAt=received.isoformat(), paymentReminderAt=(received+timedelta(days=15)).isoformat() if due else None, transportThere="shared" if person%3!=0 else "own", transportThereNote="Sraz Praha, Černý Most v 9:00. Přijdu v 8:45." if person==1 and event=="camp" else ("Sraz Praha, Černý Most v 9:00." if person%3!=0 else "Příjezd autem od 15:00."), transportBack="shared" if person%4!=0 else "own", transportBackNote="Odjezd od recepce v 10:00." if person%4!=0 else "Odvoz rodinou.", hasNoDietRestriction=not diets, dietNote="Prosím menší porce." if person==1 else ("Bez laktózy i v omáčkách." if "lactose_free" in diets else ""), health="Fiktivní údaj: sezónní alergie na pyl, vlastní léky." if person==1 else "", bankAccountNumber="2001234567" if ev["paid"] else None, bankCode="2010" if ev["paid"] else None, paymentReminderDays=14 if ev["paid"] else None))
    # Resolve by verified email, preserving a pre-existing account id.
    statements[-1] = statements[-1].replace(sql(account), f'(SELECT id FROM participant_account WHERE email={sql(email)})')
    if diets:
        statements.append(f'UPDATE registration SET diet=ARRAY[{",".join(sql(d) for d in diets)}]::diet_choice[] WHERE id={sql(rid)};')
    for key, status in statuses.items():
        term = by_term[key]
        insert("registration_term", dict(registrationId=rid, termId=ident("term/"+key), eventId=ident("event/"+event), status=status, priceMinor=term[5], decidedAt=(received+timedelta(days=1)).isoformat(), queuedAt=received.isoformat()))
        if status=="confirmed" and event=="camp":
            slot = placements[key]
            placements[key] += 1
            insert("room_placement", dict(registrationId=rid, termId=ident("term/"+key), eventId=ident("event/camp"), roomId=ident(f"room/camp/{slot//4}"), isLocked=False, placedById="$owner", placedAt=(now-timedelta(days=2)).isoformat()))
    if paid:
        insert("payment", dict(id=ident(f"payment/{event}/{person}"), organizationId=ident("org/"+ev["org"]), registrationId=rid, submissionKey=ident(f"payment-submission/{event}/{person}"), amountMinor=paid, receivedOn=(received+timedelta(days=3)).date().isoformat(), source="organizer", recordedById="$owner", createdAt=(received+timedelta(days=3)).isoformat()))
    if event=="camp":
        for q in ("pace", "workshop"):
            insert("registration_answer", dict(registrationId=rid, questionId=ident("question/"+q), optionId=ident(f"option/{q}/{(person-1)%3}"), eventId=ident("event/camp"), answeredAt=received.isoformat()))
    registrations.append(dict(id=rid,event=event,person=person,name=first+" "+last,terms=statuses,dueMinor=due,paidMinor=paid,balanceMinor=due-paid))


for person in range(1,27):
    if person==1: statuses={"c1":"confirmed", "c2":"waitlisted"}
    elif person<=7: statuses={"c1":"confirmed", "c2":"confirmed"}
    elif person<=10: statuses={"c1":"confirmed", "c3":"confirmed"}
    elif person<=15: statuses={"c1":"confirmed"}
    elif person<=21: statuses={"c2":"confirmed"}
    elif person<=23: statuses={"c3":"confirmed"}
    elif person==24: statuses={"c1":"pending", "c2":"pending"}
    elif person==25: statuses={"c2":"waitlisted"}
    else: statuses={"c3":"pending"}
    due=sum(by_term[t][5] for t,s in statuses.items() if s=="confirmed")
    paid=200000 if person==1 else (due if person%3==0 else (due//2 if person%3==1 else 0))
    registration("camp",person,statuses,paid)
for person in range(2,8):
    key="k1" if person<5 else "k2"
    registration("course",person,{key:"confirmed"},by_term[key][5] if person%2==0 else 0)
for person in range(1,6):
    registration("trip",person,{"s1":"confirmed"} if person==1 else {"s2":"confirmed"},45000)
for person in (1,8,9,10,11,12):
    registration("week",person,{"w1":"confirmed"},0)

for key in ("c1","c2","c3"):
    insert("room_publication",dict(termId=ident("term/"+key),eventId=ident("event/camp"),publishedById="$owner",publishedAt=(now-timedelta(days=1)).isoformat()))
for term_key,event,label,start,end,price,capacity in terms:
    programme=[(0,"Příjezd a přivítání","15:00","17:00","Recepce osady"),(1,"Výlet na Bukovec","09:00","16:00","Sraz u jídelny"),(2,"Dílny a hry v lese","10:00","12:00","Louka za osadou"),(3,"Večer u ohně","19:30","21:30","Ohniště"),(6,"Rozloučení a odjezd","09:00","10:00","Recepce osady")] if event=="camp" else [(0,"Zahájení a společný program","09:00","12:00",by_event[event]["location"])]
    for i,(offset,title,a,b,place) in enumerate(programme):
        insert("programme_item",dict(id=ident(f"programme/{term_key}/{i}"),eventId=ident("event/"+event),termId=ident("term/"+term_key),title=title,startDate=(date.fromisoformat(start)+timedelta(days=offset)).isoformat(),startTime=a,endTime=b,place=place,description="S sebou láhev na vodu a oblečení podle počasí.",updatedAt=stamp))

# Consistent synthetic change records: two pending tasks, one applied Adam correction.
for person in (1,4,8):
    reg=next(r for r in registrations if r['event']=='camp' and r['person']==person)
    current=f"+420601000{person:03d}"
    original="+420601009001" if person==1 else current
    proposed=current if person==1 else f"+420601009{person:03d}"
    money={"dueMinor":reg['dueMinor'],"paidMinor":reg['paidMinor'],"balanceMinor":reg['balanceMinor']}
    summary=dict(kinds=["data"],values=[dict(field="phone",original=original,proposed=proposed)],answers=[],needs=None,health=None,terms=[dict(termId=ident('term/'+t),label=by_term[t][2],startDate=by_term[t][3],endDate=by_term[t][4],priceMinor=by_term[t][5],original=s,proposed=s) for t,s in reg['terms'].items()],original=money,proposed=money)
    insert("registration_change",dict(id=ident(f"change/{person}"),registrationId=reg['id'],eventId=ident('event/camp'),status="applied" if person==1 else "pending",proposal=dict(baseVersion=0,phone=proposed,moves=[],cancelledTermIds=[]),summary=summary,createdAt=(now-timedelta(days=4)).isoformat(),decidedAt=(now-timedelta(days=4)).isoformat() if person==1 else None))
    if person==1: statements.append(f'UPDATE registration SET version=1 WHERE id={sql(reg["id"])};')

event_ids=[ident('event/'+e['key']) for e in events]
org_ids=[ident('org/'+o[0]) for o in orgs]
preflight=f"""DECLARE v_owner text; v_count integer;
BEGIN
  IF current_database() <> {sql(target_database)} OR current_user <> {sql(target_user)} THEN
    RAISE EXCEPTION 'Wrong database or role; no changes';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('akcio-sprint-review-5-2026',0));
  SELECT id INTO STRICT v_owner FROM "user" WHERE lower(btrim(email))='team4vse@seznam.cz';
  IF NOT EXISTS (SELECT 1 FROM account WHERE "userId"=v_owner AND "providerId"='credential' AND password IS NOT NULL) THEN
    RAISE EXCEPTION 'Create organizer using normal signup first; no auth rows will be seeded';
  END IF;
  SELECT count(*) INTO v_count FROM event WHERE id IN ({','.join(sql(i) for i in event_ids)});
  IF v_count=4 AND (SELECT count(*) FROM organization WHERE id IN ({','.join(sql(i) for i in org_ids)}) AND "ownerId"=v_owner)=3 THEN
    RAISE NOTICE 'Existing Sprint 5 set preserved. Run verify.sql; this is deliberately not a reset.';
    RETURN;
  END IF;
  IF v_count<>0 OR EXISTS (SELECT 1 FROM organization WHERE id IN ({','.join(sql(i) for i in org_ids)}))
    OR EXISTS (SELECT 1 FROM event WHERE "publicId" IN ({','.join(sql(e['public']) for e in events)}))
    OR EXISTS (SELECT 1 FROM organization WHERE "ownerId"=v_owner AND lower(btrim(name)) IN ({','.join(sql(n.lower()) for _,n in orgs)})) THEN
    RAISE EXCEPTION 'Partial set or naming collision; no changes. Inspect and back up exact affected rows.';
  END IF;
"""

seed="-- Additive Sprint Review 5 fixture.\n-- Does not modify auth, existing participant profiles, or earlier demo sets.\nDO $sr5$\n"+preflight+"\n"+"\n".join(statements)+"\nEND $sr5$;\n"
(OUT/'create.sql').write_text(seed)

# Photo insertion is a separate atomic operation. Never removes/replaces a photo.
photo_statements=[]
reset_photo_statements=[]
photo_manifest=[]
for e in events:
    files=sorted((ROOT.parent/'photos'/e['folder']).glob('*.jpg'))
    assert len(files)==3
    eid=ident('event/'+e['key'])
    photo_statements.append(f"IF (SELECT count(*) FROM event_photo WHERE \"eventId\"={sql(eid)}) NOT IN (0,3) THEN RAISE EXCEPTION 'Unexpected photo count: inspect and back up before editing'; END IF;")
    for i,path in enumerate(files):
        data=path.read_bytes()
        assert data[:3]==b'\xff\xd8\xff' and len(data)<=5*1024*1024
        pid=ident(f"photo/{e['key']}/{i}")
        encoded=base64.b64encode(data).decode()
        insert_photo=f"INSERT INTO event_photo(id,\"eventId\",\"contentType\",\"byteSize\",data,\"createdAt\") VALUES ({sql(pid)},{sql(eid)},'image/jpeg',{len(data)},decode({sql(encoded)},'base64'),{sql((now+timedelta(seconds=i)).isoformat())});"
        photo_statements.append(f"IF NOT EXISTS (SELECT 1 FROM event_photo WHERE id={sql(pid)}) THEN IF (SELECT count(*) FROM event_photo WHERE \"eventId\"={sql(eid)})>=3 THEN RAISE EXCEPTION 'Foreign photos present; no replacements'; END IF; {insert_photo} END IF;")
        reset_photo_statements.append(insert_photo)
        photo_manifest.append(dict(id=pid,eventId=eid,source=str(path.relative_to(ROOT.parent)),sha256=hashlib.sha256(data).hexdigest(),bytes=len(data)))
(OUT/'photos.sql').write_text('DO $sr5photos$\n'+preflight.replace("  IF v_count=4", "  IF false AND v_count=4").split('  IF v_count<>0')[0]+f"\nIF v_count<>4 OR (SELECT count(*) FROM organization WHERE id IN ({','.join(sql(i) for i in org_ids)}) AND \"ownerId\"=v_owner)<>3 THEN RAISE EXCEPTION 'Create exact four owned demo events first'; END IF;\nPERFORM 1 FROM event WHERE id IN ({','.join(sql(i) for i in event_ids)}) ORDER BY id FOR UPDATE;\n"+'\n'.join(photo_statements)+'\nEND $sr5photos$;\n')

manifest=dict(set="akcio-sprint-review-5-2026",generatedAt=stamp,organizations=[dict(id=ident('org/'+k),name=n) for k,n in orgs],events=[dict(id=ident('event/'+e['key']),organizationId=ident('org/'+e['org']),name=e['name'],publicId=e['public']) for e in events],terms=[dict(id=ident('term/'+t[0]),key=t[0],label=t[2],start=t[3],end=t[4],capacity=t[6]) for t in terms],registrations=registrations,photos=photo_manifest)
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
(OUT/'reset.sql').write_text(build_reset_sql(target_database, target_user, manifest['organizations'], manifest['events'], statements, reset_photo_statements, sql))

ids=','.join(sql(i) for i in event_ids)
verify=f'''SELECT e.id,e.name,e."publicId",e.status,e."isPublished",(SELECT count(*) FROM event_photo p WHERE p."eventId"=e.id) photos,(SELECT count(*) FROM registration r WHERE r."eventId"=e.id) registrations FROM event e WHERE e.id IN ({ids});
SELECT t.label,t."startDate",t."endDate",t."priceMinor",(SELECT sum(a."baseBeds"+a."extraBeds") FROM room_term_availability a WHERE a."termId"=t.id AND a."isAvailable") capacity,count(*) FILTER (WHERE rt.status='confirmed') confirmed,count(*) FILTER (WHERE rt.status='pending') pending,count(*) FILTER (WHERE rt.status='waitlisted') waitlisted FROM event_term t LEFT JOIN registration_term rt ON rt."termId"=t.id WHERE t."eventId"={sql(ident('event/camp'))} GROUP BY t.id ORDER BY t."startDate";
SELECT r.id,r."firstName",r."lastName",(SELECT sum(rt."priceMinor") FROM registration_term rt WHERE rt."registrationId"=r.id AND rt.status='confirmed') due_minor,(SELECT sum(p."amountMinor") FROM payment p WHERE p."registrationId"=r.id) paid_minor FROM registration r WHERE r.id={sql(ident('registration/camp/1'))};
SELECT count(*) AS scheduled_demo_jobs FROM accommodation_term_state WHERE "eventId" IN ({ids}) AND ("dueAt" IS NOT NULL OR "proposalDueAt" IS NOT NULL OR "runningRunId" IS NOT NULL OR "proposalRunningId" IS NOT NULL);
SELECT recipientEmail,status,type FROM email_delivery WHERE "registrationId" IN (SELECT id FROM registration WHERE "eventId" IN ({ids}));
'''.replace('SELECT recipientEmail','SELECT "recipientEmail"')
(OUT/'verify.sql').write_text(verify)
# Safe withdrawal is reversible and preserves accounts, history and added registrations.
(OUT/'retire.sql').write_text(f'''-- Only this set; keep evidence and all accounts. Repeat create.sql does not reopen it.
DO $retire$ BEGIN
IF current_database()<>{sql(target_database)} OR current_user<>{sql(target_user)} THEN RAISE EXCEPTION 'Wrong target'; END IF;
IF (SELECT count(*) FROM event WHERE id IN ({ids}))<>4 THEN RAISE EXCEPTION 'Incomplete set'; END IF;
UPDATE event SET status='closed',"isPublished"=false,"updatedAt"=now() WHERE id IN ({ids});
END $retire$;
''')
assert placements==dict(c1=15,c2=12,c3=5),placements
assert len([r for r in registrations if r['event']=='camp'])==26
assert registrations[0]['balanceMinor']==250000
print(json.dumps(dict(output=str(OUT),campRegistrations=26,confirmed=dict(placements),photos=len(photo_manifest),sqlBytes=len(seed.encode())),ensure_ascii=False))
