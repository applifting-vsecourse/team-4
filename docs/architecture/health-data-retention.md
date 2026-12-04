# Uchování zdravotních údajů přihlášky – návrh

**Stav:** návrh, čeká na rozhodnutí PM (#561). Dokud ho PM neschválí, žádná lhůta ani automatický výmaz se nenasadí.

Týká se pole „Zdravotní omezení“ přihlášky (`registration.health`). Jde o zvláštní kategorii osobních údajů, často o dětech. Smazání poznámky účastníkem nebo organizátorem už text odstraní z přihlášky i z celé historie změn (#561). Tento návrh řeší, jak dlouho poznámka zůstane, když ji nikdo nesmaže.

## Účel

Organizátor potřebuje poznámku k péči o účastníka během akce: vedoucí a zdravotník vědí o alergii, astmatu nebo lécích. Po skončení akce poznámka slouží jen k dořešení události z akce, například úrazu nebo dotazu pojišťovny.

## Navržená doba

- **30 dní po konci posledního termínu přihlášky.** Termín je konec dne `endDate` v časovém pásmu Europe/Prague.
- **Odhlášená přihláška** (všechny termíny zrušené): 30 dní po odhlášení, nejpozději ale 30 dní po konci posledního termínu, který měla.
- Lhůta je pro všechny akce stejná, v první verzi bez nastavení pro jednotlivé akce.

## Spouštěč a mechanismus výmazu

- Výmaz spustí čas, žádný ruční krok: jednou denně běží úloha na pozadí. Používá stejný způsob zamykání jako dnešní úlohy ubytování (`FOR UPDATE SKIP LOCKED`), takže ani dvě instance backendu neudělají výmaz dvakrát.
- Úloha nastaví `health` na prázdný text a zapíše změnu přihlášky se značkou `cleared` bez autora (systém), stejně jako ruční výmaz.
- Historie, e-maily ani žádná jiná tabulka text nedrží (#561), takže stačí vyčistit to jedno pole.
- Účastník i organizátor uvidí v historii „Zdravotní omezení: Uvedeno → Smazáno“. E-mail o výmazu se neposílá.
- Úloha zapisuje do logu jen počet vymazaných poznámek, nikdy text ani jména.

## Zálohy a obnova

- **Zálohy:** produkční zálohy databáze se uchovávají nejvýše 30 dní. Poznámka smazaná z databáze tak zmizí i ze záloh nejpozději po 30 dnech jejich rotace. Ze záloh se jednotlivé údaje nemažou.
- **Obnova:** po obnově ze zálohy se před zpřístupněním aplikace spustí úloha výmazu ručně. Smaže poznámky, kterým lhůta mezitím uplynula. Ručně smazané poznámky ze zálohy se ale vrátí, proto se obnova zapíše do provozního deníku a tým je smaže znovu podle historie změn: změna se značkou `cleared` novější než záloha.

## K rozhodnutí PM

1. Délka lhůty (navrženo 30 dní) a zda začíná koncem akce, nebo odhlášením.
2. Zda stejná pravidla platí pro „Poznámku ke stravě“. Ta může obsahovat alergie, tedy také zdravotní údaje.
3. Doba uchování záloh (navrženo nejvýše 30 dní) a kdo vede provozní deník obnov.
4. Zda účastníka informovat o výmazu: navrženo bez e-mailu, jen v historii.
