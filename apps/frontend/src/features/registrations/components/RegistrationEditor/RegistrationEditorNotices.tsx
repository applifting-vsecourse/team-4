import { IconRefresh } from "@tabler/icons-react"

import { Notice } from "@/components/Notice"
import { Button } from "@/components/ui/button"

type RegistrationEditorNoticesProps = {
  /** A newer version of the registration exists; the form cannot save over it. */
  isChangedMeanwhile: boolean
  onReload: () => void
  hasMissingAnswers: boolean
  isGenderMissing: boolean
}

export function RegistrationEditorNotices({
  isChangedMeanwhile,
  onReload,
  hasMissingAnswers,
  isGenderMissing,
}: RegistrationEditorNoticesProps) {
  return (
    <>
      {isChangedMeanwhile ? (
        <Notice
          tone="warning"
          title="Přihláška se mezitím změnila"
        >
          <p>
            Změny z tohoto formuláře by ji přepsaly, a proto je nejde uložit. Po načtení se formulář
            otevře znovu s aktuálními údaji.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReload}
          >
            <IconRefresh aria-hidden />
            Načíst přihlášku znovu
          </Button>
        </Notice>
      ) : null}
      {hasMissingAnswers || isGenderMissing ? (
        <Notice
          tone="warning"
          title="Přihláška potřebuje doplnit odpověď"
        >
          {isGenderMissing
            ? "Pokoje se dělí podle pohlaví, vyberte ho v části Osobní údaje. "
            : null}
          {hasMissingAnswers ? "Odpovězte na povinnou otázku v části Otázky pořadatele. " : null}
          Bez odpovědi nelze přidat ani nahradit termín. Údaje lze opravit a termíny odhlásit i bez
          ní.
        </Notice>
      ) : null}
    </>
  )
}
