import { IconLock } from "@tabler/icons-react"

import { FormError } from "@/components/FormError"
import { LoadError } from "@/components/LoadError"
import { Notice } from "@/components/Notice"
import { RecordUnavailable } from "@/components/RecordUnavailable"
import { Button } from "@/components/ui/button"

import { ShowcaseItem } from "@/features/design-system/components/ShowcaseItem"
import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

export function NoticesShowcase() {
  return (
    <ShowcaseSection
      id="alerts"
      title="Hlášení"
      description="Notice podle tónu, FormError u formuláře, LoadError při neúspěšném načtení."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <ShowcaseItem label="Notice info">
          <Notice
            tone="info"
            title="Změna platí jen pro nové přihlášky"
          >
            Přihlášky, které už akce přijala, si ponechávají původní účet.
          </Notice>
        </ShowcaseItem>
        <ShowcaseItem label="Notice success">
          <Notice
            tone="success"
            title="Přihlašování je otevřené"
          />
        </ShowcaseItem>
        <ShowcaseItem label="Notice warning">
          <Notice
            tone="warning"
            title="Bez platebního nastavení nelze otevřít přihlašování"
          />
        </ShowcaseItem>
        <ShowcaseItem label="Notice s vlastní ikonou">
          <Notice
            tone="info"
            icon={IconLock}
            title="Od otevření přihlašování jsou název, popis, místo, termíny a ceny zamčené"
          />
        </ShowcaseItem>
        <ShowcaseItem label="FormError">
          <FormError message="Přihlášku se nepodařilo uložit. Zkuste to prosím znovu." />
        </ShowcaseItem>
        <ShowcaseItem label="LoadError inline">
          <LoadError
            shownFrom={Date.UTC(2026, 9, 12, 12, 30)}
            onRetry={() => undefined}
          />
        </ShowcaseItem>
        <ShowcaseItem label="LoadError page">
          <LoadError
            variant="page"
            title="Katalog se nepodařilo načíst"
            onRetry={() => undefined}
          />
        </ShowcaseItem>
        <ShowcaseItem label="RecordUnavailable">
          <RecordUnavailable action={<Button variant="outline">Zpět na přehled akcí</Button>} />
        </ShowcaseItem>
      </div>
    </ShowcaseSection>
  )
}
