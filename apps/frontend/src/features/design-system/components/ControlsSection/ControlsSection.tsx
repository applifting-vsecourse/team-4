import { IconPlus, IconTrash } from "@tabler/icons-react"

import { PendingButton } from "@/components/PendingButton"
import { Button } from "@/components/ui/button"

import { FormControlsShowcase } from "@/features/design-system/components/ControlsSection/FormControlsShowcase"
import { ValidationForm } from "@/features/design-system/components/ControlsSection/ValidationForm"
import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

const BUTTON_VARIANTS = ["default", "secondary", "outline", "ghost", "link", "destructive"] as const

export function ControlsSection() {
  return (
    <>
      <ShowcaseSection
        id="buttons"
        title="Tlačítka"
      >
        <div className="flex flex-wrap gap-3">
          {BUTTON_VARIANTS.map((variant) => (
            <Button
              key={variant}
              variant={variant}
            >
              {variant}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Malé</Button>
          <Button>Výchozí</Button>
          <Button size="lg">Velké</Button>
          <Button>
            <IconPlus /> Nová přihláška
          </Button>
          <Button
            size="icon"
            variant="outline"
            aria-label="Odstranit"
          >
            <IconTrash />
          </Button>
          <Button disabled>Zakázané</Button>
          <PendingButton isPending>Ukládám…</PendingButton>
        </div>
      </ShowcaseSection>

      <FormControlsShowcase />

      <ShowcaseSection
        id="form"
        title="Validace formuláře"
        description="Odešlete prázdný formulář: chyby se zobrazí u polí a vyplněné hodnoty zůstanou."
      >
        <ValidationForm />
      </ShowcaseSection>
    </>
  )
}
