import { IconBulb } from "@tabler/icons-react"
import { Link } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

import { type EventDetail } from "@/features/events/api/eventSchemas"

type EventTip = {
  title: string
  description: string
  action: string
  hash: string
}

type EventTipsProps = {
  organizationId: string
  event: EventDetail
  tips: EventTip[]
}

const missingPresentation = (event: EventDetail) => {
  const missing = []
  if (event.photos.length === 0) missing.push("fotka")
  if (!event.contact) missing.push("veřejný kontakt")
  if (!event.conditions.trim()) missing.push("podmínky účasti")
  return missing
}

const formatList = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} a ${items.at(-1)}` : items[0]

export function getEventTips(
  event: EventDetail,
  evaluationMode?: "automatic" | "manual",
): EventTip[] {
  const missing = missingPresentation(event)
  const tips: EventTip[] = []

  if (event.status === "open" && !event.isPublished) {
    tips.push({
      title: "Zviditelněte akci v katalogu",
      description: "Zájemci ji díky tomu najdou a budou se moct přihlásit.",
      action: "Nastavit katalog",
      hash: "publication-heading",
    })
  }

  if (missing.length > 0) {
    tips.push({
      title: "Doplňte veřejnou prezentaci",
      description: `Na stránce akce zatím chybí: ${formatList(missing)}. Doplňte informace, které zájemcům pomohou s rozhodnutím.`,
      action: "Upravit prezentaci",
      hash: "public-presentation-heading",
    })
  }

  if (evaluationMode === "manual") {
    tips.push({
      title: "Automatické přepočítávání návrhu",
      description: "Návrh přijetí se přepočítá při změně údajů. Účast dál potvrzujete vy.",
      action: "Nastavit automatizaci",
      hash: "automation-heading",
    })
  }

  return tips
}

export function EventTips({ organizationId, event, tips }: EventTipsProps) {
  if (tips.length === 0) return null

  return (
    <section
      aria-label="Tipy pro akci"
      className="w-full"
    >
      <h2 className="mb-3 text-h4">Tipy pro akci</h2>
      <ul className="flex flex-col gap-3">
        {tips.map((tip) => (
          <li key={tip.hash}>
            <Card padding="compact">
              <CardContent>
                <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <IconBulb
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-sm font-semibold">{tip.title}</h3>
                      <p className="text-sm text-muted-foreground">{tip.description}</p>
                    </div>
                  </div>
                  <Button
                    asChild
                    variant="link"
                    size="sm"
                    className="self-start sm:shrink-0"
                  >
                    <Link
                      to={ROUTES.eventSettings}
                      params={{ organizationId, eventId: event.id }}
                      hash={tip.hash}
                    >
                      {tip.action}
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
