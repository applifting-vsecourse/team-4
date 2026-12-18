import { useState } from "react"
import { IconCalendarX } from "@tabler/icons-react"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { ConfirmDeleteDialog } from "@/components/ConfirmDeleteDialog"
import { DefinitionList } from "@/components/DefinitionList"
import { DefinitionRow } from "@/components/DefinitionRow"
import { EmptyState } from "@/components/EmptyState"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Money } from "@/components/Money"
import { PageSection } from "@/components/PageSection"
import { RefreshButton } from "@/components/RefreshButton"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { CollapsibleSection } from "@/components/ui/collapsible-section"
import { Skeleton } from "@/components/ui/skeleton"

import { NoticesShowcase } from "@/features/design-system/components/DataDisplaySection/NoticesShowcase"
import { OccupancyProgress } from "@/features/design-system/components/DataDisplaySection/OccupancyProgress"
import { TableShowcase } from "@/features/design-system/components/DataDisplaySection/TableShowcase"
import { ShowcaseItem } from "@/features/design-system/components/ShowcaseItem"
import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

export function DataDisplaySection() {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  return (
    <>
      <ShowcaseSection
        id="collapsible-section"
        title="Sbalitelná sekce"
        description="Celý nadpis ovládá obsah; otevření i zavření plynule přechází podle výšky obsahu."
      >
        <CollapsibleSection
          headingId="design-system-collapsible-section"
          title="Nastavení účasti"
        >
          <p className="text-sm text-muted-foreground">
            Sdílená sekce zachovává obsah při sbalení a animuje změnu výšky.
          </p>
        </CollapsibleSection>
        <CollapsibleSection
          headingId="design-system-inline-count"
          title="K vyřízení"
          badgePlacement="title"
          badge={<Badge variant="warning">5</Badge>}
        >
          <p className="text-sm">Počet zůstává u názvu i při sbalení.</p>
        </CollapsibleSection>
      </ShowcaseSection>

      <ShowcaseSection
        id="badges"
        title="Štítky stavu"
        description="success = potvrzeno / zaplaceno, warning = náhradník / přeplatek, destructive-subtle = chyba."
      >
        <div className="flex flex-wrap gap-2">
          <Badge>default</Badge>
          <Badge variant="secondary">secondary</Badge>
          <Badge variant="muted">muted</Badge>
          <Badge variant="outline">outline</Badge>
          <Badge variant="destructive">destructive</Badge>
          <Badge variant="success">Potvrzeno</Badge>
          <Badge variant="warning">Náhradník</Badge>
          <Badge variant="destructive-subtle">Chyba</Badge>
        </div>
        <ShowcaseItem label="Stavy akce">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Přihlašování otevřeno</Badge>
            <Badge variant="secondary">V katalogu</Badge>
          </div>
        </ShowcaseItem>
      </ShowcaseSection>

      <NoticesShowcase />

      <ShowcaseSection
        id="page-actions"
        title="Akce stránky"
      >
        <div className="flex flex-wrap items-center gap-4">
          <BackLink to={ROUTES.designSystem}>Zpět na přehled</BackLink>
          <RefreshButton
            isRefreshing={false}
            onRefresh={() => undefined}
          />
          <ConfirmDeleteDialog
            isOpen={isDeleteOpen}
            onOpenChange={setIsDeleteOpen}
            trigger={<Button variant="destructive">Odstranit termín</Button>}
            title="Odstranit termín „Turnus 1“?"
            consequence="Termín se z akce trvale odstraní."
            onConfirm={() => setIsDeleteOpen(false)}
          />
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="page-section"
        title="Sekce stránky"
      >
        <PageSection
          title="Seznam přihlášek"
          actions={
            <RefreshButton
              isRefreshing={false}
              onRefresh={() => undefined}
            />
          }
        >
          <Card>
            <CardContent>
              <p className="text-sm">Obsah sekce</p>
            </CardContent>
          </Card>
        </PageSection>
      </ShowcaseSection>

      <TableShowcase />

      <ShowcaseSection
        id="states"
        title="Načítání a prázdný stav"
      >
        <div className="grid gap-6 sm:grid-cols-2">
          <ShowcaseItem label="Skeleton">
            <LoadingBlock
              label="Načítání"
              className="space-y-3"
            >
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </LoadingBlock>
          </ShowcaseItem>
          <ShowcaseItem label="EmptyState">
            <EmptyState
              icon={IconCalendarX}
              title="Zatím žádné akce"
              description="Vytvořte první akci a otevřete přihlášky."
              action={<Button>Vytvořit akci</Button>}
            />
          </ShowcaseItem>
          <ShowcaseItem label="DefinitionList inline + Money">
            <DefinitionList>
              <DefinitionRow label="Cena celkem">
                <Money minor={480_000} />
              </DefinitionRow>
              <DefinitionRow
                label="Zbývá zaplatit"
                isEmphasised
              >
                <Money
                  minor={240_000}
                  isEmphasised
                />
              </DefinitionRow>
            </DefinitionList>
          </ShowcaseItem>
          <ShowcaseItem label="DefinitionList stacked">
            <DefinitionList layout="stacked">
              <DefinitionRow label="Místo">Chata Pod Lesem, Krkonoše</DefinitionRow>
              <DefinitionRow label="Popis">
                Čtrnáct dní her, výletů a táboráků pro děti od 8 do 14 let.
              </DefinitionRow>
            </DefinitionList>
          </ShowcaseItem>
          <ShowcaseItem label="Progress">
            <OccupancyProgress />
          </ShowcaseItem>
          <ShowcaseItem label="Avatar">
            <div className="flex gap-2">
              <Avatar>
                <AvatarFallback>JN</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarFallback>PS</AvatarFallback>
              </Avatar>
            </div>
          </ShowcaseItem>
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="card"
        title="Karta"
      >
        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle>Letní tábor 2027</CardTitle>
            <CardDescription>5.–19. 7. 2027 · Chata Javor</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <p>Obsazeno 32 z 40 lůžek, 3 náhradníci.</p>
            </div>
          </CardContent>
          <CardFooter>
            <div className="flex gap-2">
              <Button>Přihlášky</Button>
              <Button variant="outline">Upravit</Button>
            </div>
          </CardFooter>
        </Card>
        <Card
          padding="compact"
          className="max-w-sm"
        >
          <CardHeader>
            <CardTitle>Kompaktní karta</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">Menší odsazení pro stručné souhrny.</p>
          </CardContent>
        </Card>
      </ShowcaseSection>
    </>
  )
}
