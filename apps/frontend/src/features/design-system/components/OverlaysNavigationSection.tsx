import { useState } from "react"
import { IconCreditCard, IconDots, IconLayoutDashboard, IconUsers } from "@tabler/icons-react"
import { toast } from "sonner"

import { InfoTooltip } from "@/components/InfoTooltip"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Combobox } from "@/components/ui/combobox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

import { ShowcaseItem, ShowcaseSection } from "./ShowcaseSection"

const EVENTS = [
  { value: "summer", label: "Letní tábor 2027" },
  { value: "winter", label: "Zimní lyžařský kurz 2027" },
  { value: "weekend", label: "Víkendovka Javor" },
]

const SIDEBAR_ITEMS = [
  { label: "Přehled", icon: IconLayoutDashboard, isActive: true },
  { label: "Přihlášky", icon: IconUsers, isActive: false },
  { label: "Platby", icon: IconCreditCard, isActive: false },
]

function EventCombobox() {
  const [value, setValue] = useState("")
  return (
    <Combobox
      aria-label="Akce"
      options={EVENTS}
      value={value}
      onValueChange={setValue}
      placeholder="Vyberte akci"
      searchPlaceholder="Hledat akci…"
      emptyText="Nic nenalezeno."
    />
  )
}

export function OverlaysNavigationSection() {
  return (
    <>
      <ShowcaseSection
        id="overlays"
        title="Překryvné prvky"
        description="Ověřte ovládání klávesnicí: Enter otevře, Esc zavře, zaměření se vrátí na spouštěč."
      >
        <div className="grid gap-6 sm:grid-cols-2">
          <ShowcaseItem label="Dialog">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="destructive">Zrušit přihlášku</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Zrušit přihlášku?</DialogTitle>
                  <DialogDescription>
                    Uvolněné lůžko automaticky obsadí první náhradník. Akci nelze vrátit.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Ponechat</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button variant="destructive">Zrušit přihlášku</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </ShowcaseItem>
          <ShowcaseItem label="Combobox (Popover + Command)">
            <EventCombobox />
          </ShowcaseItem>
          <ShowcaseItem label="DropdownMenu">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Akce s přihláškou"
                >
                  <IconDots />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem>Zobrazit detail</DropdownMenuItem>
                <DropdownMenuItem>Zaznamenat platbu</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive">Zrušit</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </ShowcaseItem>
          <ShowcaseItem label="Tooltip · Toast">
            <div className="flex flex-wrap gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline">Najeďte myší</Button>
                </TooltipTrigger>
                <TooltipContent>Variabilní symbol je jedinečný v rámci organizace</TooltipContent>
              </Tooltip>
              <Button
                variant="outline"
                onClick={() => toast.success("Platba zaznamenána")}
              >
                Toast
              </Button>
              <Button
                variant="outline"
                onClick={() => toast.error("Platbu se nepodařilo uložit")}
              >
                Chybový toast
              </Button>
              <Button
                variant="outline"
                onClick={() => toast.warning("Termín je skoro plný")}
              >
                Varovný toast
              </Button>
              <Button
                variant="outline"
                onClick={() => toast.info("Návrh se přepočítává")}
              >
                Informační toast
              </Button>
            </div>
          </ShowcaseItem>
          <ShowcaseItem label="InfoTooltip">
            <div className="flex items-center gap-1">
              <span>Zveřejnit rozdělení</span>
              <InfoTooltip
                label="Jak funguje zveřejnění rozdělení"
                text="Účastníci uvidí své pokoje podle uloženého rozdělení tohoto termínu. Připravený návrh se zobrazí až po jeho použití."
              />
            </div>
          </ShowcaseItem>
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="navigation"
        title="Navigace"
      >
        <ShowcaseItem label="Breadcrumb">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#navigation">Akce</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#navigation">Letní tábor 2027</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Přihlášky</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </ShowcaseItem>
        <ShowcaseItem label="Tabs — attached panel (variant=attached)">
          <Tabs
            defaultValue="all"
            variant="attached"
          >
            <TabsList>
              <TabsTrigger value="all">Vše</TabsTrigger>
              <TabsTrigger value="confirmed">Potvrzené</TabsTrigger>
              <TabsTrigger value="waitlist">Náhradníci</TabsTrigger>
            </TabsList>
            <TabsContent value="all">
              <p className="text-sm text-muted-foreground">43 přihlášek</p>
            </TabsContent>
            <TabsContent value="confirmed">
              <p className="text-sm text-muted-foreground">40 potvrzených</p>
            </TabsContent>
            <TabsContent value="waitlist">
              <p className="text-sm text-muted-foreground">3 náhradníci</p>
            </TabsContent>
          </Tabs>
        </ShowcaseItem>
        <ShowcaseItem label="Sidebar (collapsible=none, zde ve zmenšeném rámu)">
          <div className="overflow-hidden rounded-lg border border-border">
            <SidebarProvider className="min-h-0">
              <Sidebar
                collapsible="none"
                className="h-64"
              >
                <SidebarContent>
                  <SidebarGroup>
                    <SidebarGroupLabel>Organizace</SidebarGroupLabel>
                    <SidebarMenu>
                      {SIDEBAR_ITEMS.map((item) => (
                        <SidebarMenuItem key={item.label}>
                          <SidebarMenuButton isActive={item.isActive}>
                            <item.icon />
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroup>
                </SidebarContent>
              </Sidebar>
              <div className="flex-1 bg-background p-4 text-sm text-muted-foreground">
                Obsah stránky
              </div>
            </SidebarProvider>
          </div>
        </ShowcaseItem>
      </ShowcaseSection>
    </>
  )
}
