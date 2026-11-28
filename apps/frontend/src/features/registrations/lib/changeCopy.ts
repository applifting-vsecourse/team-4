/**
 * Who edits the registration: the participant their own (F35-2a) or the
 * organizer for them (F10-1). The form and its review are the same; only the
 * sentences that speak to the person differ.
 */
export type ChangeAudience = "participant" | "organizer"

type ChangeCopy = {
  addedTerm: string
  removedTerm: string
  removedAll: string
  everyTermHeld: string
  financialImpact: string
  addedTerms: (labels: string, price: string) => string
}

export const CHANGE_COPY: Record<ChangeAudience, ChangeCopy> = {
  participant: {
    addedTerm:
      "Stávající termíny zůstanou. Účast se vyhodnotí podle kapacity: při volném místě bude potvrzena, jinak budete náhradníkem. Cena se přičte po potvrzení místa.",
    removedTerm: "Místo se uvolní a storno poplatek řeší organizátor podle podmínek akce.",
    removedAll:
      "Celá přihláška bude odhlášená. Storno poplatek řeší organizátor podle podmínek akce.",
    everyTermHeld: "Další termín není k dispozici, na přihlášce už máte všechny termíny akce.",
    financialImpact: "Storno poplatek a případnou vratku řeší organizátor podle podmínek akce.",
    addedTerms: (labels, price) =>
      `Účast v termínu ${labels} se vyhodnotí podle kapacity: při volném místě bude potvrzena, jinak budete náhradníkem. Potvrzená místa ve stávajících termínech zůstávají. Po potvrzení místa se k ceně přidá ${price}.`,
  },
  organizer: {
    addedTerm:
      "Stávající termíny zůstanou. Termín čeká na běžné vyhodnocení a v pořadí se řadí od okamžiku přidání. Úprava účast nepotvrzuje. Cena se přičte po potvrzení místa.",
    removedTerm: "Uvolní se jen místo, které účastník skutečně drží. Storno poplatky se nemění.",
    removedAll:
      "Celá přihláška bude odhlášená. Uvolní se jen skutečně držená místa, storno poplatky se nemění.",
    everyTermHeld: "Další termín není k dispozici, přihláška už má všechny termíny akce.",
    financialImpact:
      "Úprava nemění platby ani storno poplatky. Případné vyrovnání řešte podle podmínek akce.",
    addedTerms: (labels, price) =>
      `Termín ${labels} čeká na běžné vyhodnocení a v pořadí se řadí od okamžiku přidání, ne od data přihlášky. Úprava účast nepotvrzuje ani nepřeskočí náhradníky. Po potvrzení místa se k ceně přidá ${price}.`,
  },
}

/** After the organizer saves, the participant is told (F10-1). */
export const ORGANIZER_MAIL_NOTICE = "Po uložení dostane účastník e-mail se shrnutím změny."
