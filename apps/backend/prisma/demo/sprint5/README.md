# Sprint Review 5: samostatná demo sada

Seed přidává samostatnou sadu Sprintu 5; příkaz `demo:reset:s5` ji obnovuje po
zkoušce. Ani jeden postup nemaže sadu Sprintu 4, existující autentizační
záznamy, účastnické profily ani akce mimo čtyři pevná ID Sprintu 5.

## Lokální dev databáze

Z kořene repozitáře spusťte:

```sh
pnpm demo:seed:s5
```

Příkaz používá `DATABASE_URL` a `NODE_ENV` z `apps/backend/.env` (proměnné
prostředí mají přednost). Vyžaduje nainstalované závislosti, Python 3, dostupný
lokální PostgreSQL a aktuální migrace (`pnpm backend migrate`). Backend ani
frontend kvůli vložení dat nemusí běžet. Servery příkaz nespouští ani nerestartuje.

Přidá stejnou výchozí sadu jako sdílené demo: tři organizace, čtyři akce,
43 přihlášek a 12 fotografií. Zachová ostatní data i existující účty.
Lokální názvy organizací mají příponu ` (Sprint 5)`, aby nekolidovaly se sadou
Sprintu 4 pod stejným organizátorem. Názvy akcí a jejich obsah odpovídají stage.
Opakované spuštění zachová změny ze zkoušky; není to reset. Částečnou sadu nebo
kolize odmítne. Data a fotografie vkládá v jedné transakci, dočasné SQL uklidí.

### Obnovení po zkoušce

Z kořene repozitáře spusťte:

```sh
pnpm demo:reset:s5
```

Obnoví výchozí čtyři akce, 43 přihlášek a 12 fotografií. Smaže i přihlášky,
platby, importy, změny, návrhy pokojů a historii vytvořenou při zkoušce **uvnitř
těchto čtyř akcí**. Účty organizátora a účastníků, hesla, profily a relace
zachová. Zachová i jinou akci stejného organizátora ve stejné organizaci.
Názvy tří demo organizací a členství jejich vlastníka vrátí do výchozího stavu;
další členy organizací nemění.

Používá stejné lokální ochrany a požadavky jako seed; vzdálenou databázi ani
`team_4` tento příkaz nepřijme. Data i fotografie se obnovují v jedné transakci.
Chyba v kterékoli části vrátí zpět celou operaci. Lze jej spustit opakovaně i
před prvním seedem. Účet bez hesla vyžaduje standardní nastavení přístupu stejně
jako původní seed.

Po resetu obnovte stránky aplikace. Rozepsaný neodeslaný formulář v prohlížeči
není součást databáze; jeho hodnoty reset nevymaže. Nové platební odkazy mohou
mít jiné tokeny; používejte aktuální odkazy z obnovené přihlášky. Zprávy již
doručené do skutečné e-mailové schránky reset neodstraní.

Organizátor je `team4vse@seznam.cz`. Pokud lokálně neexistuje, vytvoří jej přes
běžné BetterAuth registrační API s heslem z `SEED_PASSWORD`, případně s lokálním
výchozím heslem `akcio-demo-heslo`. Existujícímu účtu heslo nemění. Účet bez
credential přihlášení vyžaduje nejprve nastavit heslo standardní autentizací.
Případně nově vytvořený účet zůstane zachovaný i při pozdější kolizi demo dat.
Registrační e-mail zpracovává pouze konzolový mailer stejně jako běžný dev seed.

Povoleny jsou jen `NODE_ENV=development/test` a PostgreSQL na `localhost`,
`127.0.0.1` nebo `::1`. Databázi `team_4`, vzdálené hosty a parametry URL
kromě `schema=public` příkaz odmítne před připojením. Generované SQL navíc
kontroluje přesný název lokální databáze a roli. Výchozí generování pro Adminer
níže dál vyžaduje `team_4/team_4`.

Po spuštění otevřete <http://localhost:3050/e/s5-lipa-tabor> nebo se přihlaste
jako organizátor. Jde o výchozí fixture; pozdější ruční změny ze stage ani jeho
přístupové tokeny se nekopírují. Účastnický přístup k Adamovi použije běžný magic
link z lokálního konzolového maileru.

## Cíl a přístup

- Sdílený stage: <https://team-4.vsepractical.applifting.dev>.
- Adminer: <https://db.vsepractical.applifting.dev>, PostgreSQL, server
  `shared-postgres`, databáze a uživatel `team_4`.
- Organizátora `team4vse@seznam.cz` nejdřív standardně zaregistrujte/přihlaste.
  Skript vyžaduje existující credential account; žádný účet ani heslo nevytváří.
- Existující účastnický účet stejného e-mailu se použije beze změny profilu,
  vazeb, přihlášek a relací.

Před zápisem porovnejte identitu databáze, aktuální katalog a nasazené migrace.
Samotný úspěch lokální validace není důkaz naplnění stage.

## Vygenerování a první naplnění

```sh
python3 apps/backend/prisma/demo/sprint5/generate.py
```

Výstupy vzniknou mimo repozitář v `~/.codex/artifacts/akcio-sprint-review-5/`.
Volitelným prvním argumentem lze změnit výstupní adresář. Generátor nepotřebuje
hesla ani síť. `manifest.json` obsahuje přesné ID každého vloženého záznamu.
UUID vycházejí z pevného namespace `a5c10500-2026-7000-8000-000000000005`.

1. Zjistěte, zda přesné ID z manifestu na stage již existují. Při kolizi nebo
   částečné sadě skript skončí bez změn. Neodstraňujte kolizi resetem.
2. Pokud by bylo nutné upravovat existující sadu, nejprve exportujte dotčené
   řádky v Admineru do soukromé zálohy mimo repozitář, včetně fotografií.
   Registrační řádky obsahují platební capability tokeny; zálohu nesdílejte
   a nevkládejte do Gitu. Přístupové tabulky neexportujte.
3. V Admineru spusťte celý `create.sql` přes Import. Jediný blok `DO` je
   atomický. Výhradně přidává novou sadu a krátce drží její advisory lock;
   nevypíná omezení a nezamyká plošně tabulky aplikace.
4. Spusťte celý `photos.sql` přes Import. Přidá tři fotografie na každou
   ze čtyř přesně identifikovaných akcí. Nikdy nic nemaže ani nenahrazuje.
5. Spusťte `verify.sql` a proveďte průchod přes nasazené UI.

Fotografie pocházejí výhradně z existující složky `../photos/`; zdroje a licence
jsou uvedené v [původním README](../README.md#fotky-akcí). Generátor ověřuje
JPEG signaturu, velikost do 5 MB a tři soubory na akci. Manifest obsahuje SHA-256
originálů. Limity odpovídají současnému modelu; skutečné načítání a ořez je
nutné ověřit v katalogu a galerii.

## Připravené hodnoty

| Organizace         | Obsah                                     |
| ------------------ | ----------------------------------------- |
| Spolek Lípa        | Tábor v Jizerkách, Kurz první pomoci      |
| Horský klub Sever  | Výstup na Sněžku, minulý i budoucí termín |
| Lesní dobrovolníci | Probíhající dobrovolnický týden           |

| Termín tábora         | Datum             | Potvrzení / kapacita | Čeká / náhradníci |
| --------------------- | ----------------- | -------------------- | ----------------- |
| Letní turnus I        | 10.–16. 7. 2027   | 15 / 24              | 1 / 0             |
| Letní turnus II       | 17.–23. 7. 2027   | 12 / 12              | 1 / 2             |
| Srpnové dobrodružství | 31. 7.–6. 8. 2027 | 5 / 16               | 1 / 0             |

Tábor má 26 přihlášek, 32 potvrzených účastí v termínech, platební povinnost
144 000 Kč, zaevidováno 69 500 Kč a zbývá 74 500 Kč. Částky se počítají
z termínů a plateb. Účast v několika termínech se nesmí zaměnit za počet osob.

Adam Král (`team4vse@seznam.cz`, VS `9500000001`) má potvrzený první turnus
za 4 500 Kč, druhý jako náhradník bez další povinnosti, platbu 2 000 Kč
a zbytek 2 500 Kč. Má společnou dopravu oběma směry, běžnou stravu s poznámkou,
odpovědi na dvě otázky, zveřejněnou Chatku Buk a program prvního turnusu.

Šest osob má navazující první a druhý turnus; tři mají první a třetí turnus
s přestávkou. Doprava musí slučovat navazující pobyt. Stravování počítá
potvrzené účasti a kombinace diet jako jednu porci. Kratší individuální pobyt
se nevymýšlí: současné schéma jej neobsahuje.

Kromě tábora je šest přihlášek na kurz, pět na výstup a šest na dobrovolnictví.
Adam má minulý výstup 22. 11. 2026 a probíhající dobrovolnictví 1.–14. 12. 2026.

Historie obsahuje konzistentní fiktivní opravu Adamova telefonu a dvě čekající
žádosti o opravu telefonu. Tyto počáteční záznamy jsou fixtures. Při živé
přípravě byla standardním organizátorským formulářem doplněna Adamova poznámka
k cestě tam na `Sraz Praha, Černý Most v 9:00. Přijdu v 8:45.`. Tato skutečná
změna je v historii a vyvolala jediný reprezentativní systémový e-mail.

## Stabilita a pošta

Nové akce používají aplikační ruční vyhodnocení a vypnutý automatický návrh
pokojů. Seed nepřidává naplánované úlohy, result events ani email deliveries.
Nastavení existujících akcí a globálních workerů zůstávají beze změny.
`verify.sql` kontroluje frontu pouze této sady.

Další účastníci mají adresy `sr5.pNN@example.com`. Produkční `MailModule`
obaluje SMTP službou `ReservedDomainEmailService`, která tyto adresy neposílá
poskytovateli. Seed sám žádnou poštu nevyvolá. Jedinou cílovou schránkou pro
živý demonstrační e-mail je `team4vse@seznam.cz`.

## Opakování a obnova na sdíleném stage

Hotový [reset.sql](reset.sql) je přímo v této složce repozitáře. Obsahuje i
fotografie a je určený pro sdílenou databázi a roli `team_4`. Pro lokální reset
použijte `pnpm demo:reset:s5`.

Po změně generátoru nebo zdrojových fotografií obnovte soubor v repozitáři:

```sh
python3 apps/backend/prisma/demo/sprint5/generate.py
cp ~/.codex/artifacts/akcio-sprint-review-5/reset.sql apps/backend/prisma/demo/sprint5/reset.sql
```

V Admineru nejprve ověřte databázi i roli `team_4`, exportujte dotčené demo řádky do
soukromé zálohy a pak importujte **celý `reset.sql`**. Ten sám obnoví data i
fotografie; `create.sql` ani `photos.sql` už následně spouštět nemusíte.
Ověřte výsledek pomocí `verify.sql` a obnovte stránky aplikace.

Reset pracuje pouze se čtyřmi ID akcí a jejich očekávanými organizacemi z
manifestu. Při jiném vlastníkovi nebo jiném přiřazení akce k organizaci skončí
bez změn. Odmítne i běžící vyhodnocení/návrh pokojů, právě odesílaný demo e-mail
nebo účetní vazbu na platbu jiné akce. Vyčkejte dokončení operace nebo vazbu
nejprve prověřte; neobcházejte ochrany.

Během resetu s demo akcemi nikdo nepracuje. Stejně jako reset Sprintu 4 krátce
zamkne sdílené tabulky; jen uvnitř této transakce pozastaví pět pojmenovaných
ochran neměnné historie, smaže historii čtyř demo akcí a ochrany znovu zapne.
Ostatní zápisy nemohou během pozastavení proběhnout. Cizí klíče a ostatní
omezení se nevypínají. Zámky mají limit čekání pět sekund a případná chyba
vrátí data i nastavení ochran. Žádné účty, hesla nebo přihlášené relace nemaže.

- `create.sql` na celé existující sadě nic nezmění. Neobnovuje částky po
  ručně provedených platbách, nemaže přihlášky ze zkoušky a neobnovuje heslo.
- `photos.sql` je také opakovatelný: přesná ID zachová; při cizích fotografiích
  nebo neočekávaném počtu odmítne zásah. Neřeší chybějící fotografie mazáním.
- Pro bezpečné stažení demo akcí z katalogu slouží `retire.sql`: zavře a skryje
  jen čtyři ID z manifestu. Zachová všechny důkazy, fotografie a přístupy.
  Před tímto zásahem exportujte čtyři řádky `event` pro obnovu jejich nastavení.
- Pro zachování vybraných změn místo úplného resetu použijte běžné UI nebo
  cílenou obnovu konkrétních řádků ze soukromé zálohy. Mimo explicitní reset
  demo sady neměnnou historii nemažte a její ochrany neobcházejte.
- **Nepoužívat** původní `demo-create.sql`, `demo-delete.sql` ani fotografický
  skript vybírající akce podle názvu. Jejich rozsah je pro tuto sadu nevhodný.

## Příprava formuláře před stopkami

Veřejný detail hlavní akce je `/e/s5-lipa-tabor`. Adam již má přihlášku,
proto pro připravenou novou přihlášku použijte zvláštní nepřihlášenou relaci
a rezervovanou adresu `sr5.rehearsal@example.com`, například jméno Tomáš Dvořák.
Vyplňte běžný formulář a dojděte na „Souhrn a odeslání“. **Neodesílejte jej**.
Stav nechávejte v otevřené kartě; obnovování stránky může rozepsaný stav ztratit.
Tím se neobchází zákaz duplicit a Adamova přihláška zůstává jediná.
Přechod z tohoto souhrnu na Adamovu uloženou přihlášku je záměrné přepnutí
do předem připravené účastnické relace, nikoli výsledek živého odeslání.

Organizátora přihlaste standardním heslem, Adama běžným magic linkem ze
schránky. Hesla, cookies ani magic linky nikdy neukládejte do předání nebo Gitu.

## Ověřené nasazené prostředí a překážky

Stav k přípravě 5. 12. 2026: cílová identita Admineru ověřena jako
`team_4/team_4`, IP `10.0.1.7`; veřejný katalog souhlasí s databází.
Nejnovější ověřený úspěšný deploy je commit
`69927bfbdab25c8e4909fe5a6b5e2fe90299af70`.
Nasazené schéma obsahuje obousměrnou dopravu a zdravotní údaje mimo historii.
Kratší pobyt [S5-05](https://github.com/applifting-vsecourse/team-4/issues/507)
je nedodaný stretch. Systémové e-maily
[S5-T09](https://github.com/applifting-vsecourse/team-4/issues/580)
jsou na aktuálním boardu stále ve Sprint Backlog.

Generování a dvojí spuštění dat i fotografií byly ověřené se všemi aktuálními
migracemi v nové dočasné lokální databázi; po validaci byla odstraněna.
Následně byly `create.sql` a `photos.sql` **skutečně spuštěny na stage**.
Po opravě tří nových fixture záznamů historie obsahuje generátor i interní
`summary.kinds` a `proposal.baseVersion`, které vyžaduje aplikační repository.

Přes nasazené UI byly ověřeny:

- Tři organizace, jejich neprázdné seznamy akcí a přepínání mezi nimi.
- Landing page, katalog, čtyři veřejné detaily a všech 12 načtených fotografií
  včetně náhledů a ořezu galerií.
- Vyplněný neodeslaný formulář na kroku „Souhrn a odeslání“.
- Adamův účastnický přístup skutečným magic linkem, aktuální i proběhlé účasti,
  detail při šířce 390 px, částka 2 500 Kč, Chatka Buk a program prvního turnusu.
- Přehled, Statistiky, 26 přihlášek, detail Adama, opravená historie, vstup
  do úpravy a standardní uložení poznámky k dopravě.
- Doprava ve všech třech termínech oběma směry. U prvního turnusu přijíždí
  společně 10 a vlastní dopravou 5 osob; odjíždí 7 a 2. Šest účastníků zůstává
  na navazující druhý turnus, proto z prvního neodjíždějí.
- Denní stravování 15 / 12 / 5 osob podle termínu, samostatné i kombinované
  diety, skutečný tisk kuchyně i dopravy. První turnus byl ověřen v tisku i
  s Adamem a jeho aktualizovanou poznámkou.
- Stažené CSV kuchyně: sedm kalendářních dnů, kategorie se každý den sečtou na
  15 osob. Počty byly nezávisle porovnány s exportovanými termínovými účastmi.
- E-mail „akc.io — změna přihlášky: Tábor v Jizerkách“ byl **doručen do Seznamu 5. 12. 2026 ve 14:14**. Ukazuje 4 500 / 2 000 / 2 500 Kč, potvrzený první
  turnus a náhradnický druhý. Databáze potvrzuje jednu `participant_update`
  delivery ve stavu `accepted` na cílovou adresu. Není to náhled šablony.

Na konci kontroly nemá tato sada žádné naplánované ani běžící vyhodnocení nebo
návrhy pokojů. Původních 16 akcí, 13 organizací, 32 přihlášek a 33 účastnických
účtů má shodné počty i MD5 celých řádků před a po naplnění. Přístupy organizátora
a existující účastnické vazby zůstaly zachované.

Konkrétní překážky produktu / nasazení:

- [F38-1](https://github.com/applifting-vsecourse/team-4/issues/514) je na boardu
  Done, ale nasazený organizátorský detail ani po otevření v nové kartě nemá
  záložky. Obsah a tlačítko úpravy fungují; záložky nelze v tomto buildu ukázat.
- [S5-05](https://github.com/applifting-vsecourse/team-4/issues/507) je stále
  Product Backlog (stretch). Pozdější příjezd / dřívější odjezd nebyl nasazen.
- [S5-T09](https://github.com/applifting-vsecourse/team-4/issues/580) je stále
  Sprint Backlog. Doručený e-mail je skutečný aktuální výstup aplikace;
  nedokazuje dokončení plánované další úpravy systémových e-mailů.

Soukromý snapshot skutečných demo řádků je mimo repozitář v
`~/.codex/artifacts/akcio-sprint-review-5/private-backups/`, s oprávněními 0700
pro složku a 0600 pro soubory. Obsahuje i capability tokeny registračních řádků,
proto jej nesdílejte. Zdrojové fotografie a jejich přesné ID jsou reprodukovatelné
z generátoru. Query exporty `.query.sql` nejsou datové zálohy; skutečná data jsou
v `stage-demo-snapshot-after-email.csv`. Historii a stav před dvěma dílčími
úpravami zachycují také JSON recovery kopie, rekonstruované z uložených řádků
a přímo ověřených původních hodnot. Při obnově ponechte audit a odeslané zprávy.

Přímé odkazy a checklist jsou v [HANDOFF.md](HANDOFF.md).
