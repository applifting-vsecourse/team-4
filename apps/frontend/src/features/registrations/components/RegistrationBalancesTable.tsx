import { useLayoutEffect, useRef, useState } from "react"
import { IconSearch, IconX } from "@tabler/icons-react"
import { createPortal } from "react-dom"

import { SECTIONS } from "@/app/routes"
import { EmptyState } from "@/components/EmptyState"
import { LoadError } from "@/components/LoadError"
import { LoadingBlock } from "@/components/LoadingBlock"
import { Money } from "@/components/Money"
import { PAYMENT_FILTER_OPTIONS, PaymentStateBadge } from "@/components/PaymentStateBadge"
import { RegistrationCell } from "@/components/RegistrationCell"
import { RegistrationNameCell } from "@/components/RegistrationNameCell"
import { SortableTableHead, type SortDirection } from "@/components/SortableTableHead"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

import type {
  PaymentFilter,
  RegistrationBalance,
} from "@/features/registrations/api/eventRegistrationSchemas"

type Filter = "all" | PaymentFilter
type Sort = "participant" | "variableSymbol" | "paymentState" | "amountDue" | "paid" | "balance"

type Props = {
  organizationId: string
  eventId: string
  balances: RegistrationBalance[]
  isLoading: boolean
  isError: boolean
  query: string
  status: Filter
  sort: Sort
  direction: SortDirection
  onQueryChange: (value: string) => void
  onStatusChange: (value: Filter) => void
  onSort: (key: Sort, direction: SortDirection) => void
  onClear: () => void
}

const [OWING_FILTER, PAID_FILTER, OVERPAID_FILTER, NONE_FILTER] = PAYMENT_FILTER_OPTIONS

const STATUS_LABELS: Record<Filter, string> = {
  all: "Všechny",
  none: NONE_FILTER.label,
  owing: OWING_FILTER.label,
  paid: PAID_FILTER.label,
  overpaid: OVERPAID_FILTER.label,
}

const PAYMENT_STATE_LABELS: Record<RegistrationBalance["paymentState"], string> = {
  none: NONE_FILTER.label,
  unpaid: OWING_FILTER.label,
  partial: OWING_FILTER.label,
  paid: PAID_FILTER.label,
  overpaid: OVERPAID_FILTER.label,
}

export function RegistrationBalancesTable({
  organizationId,
  eventId,
  balances,
  isLoading,
  isError,
  query,
  status,
  sort,
  direction,
  onQueryChange,
  onStatusChange,
  onSort,
  onClear,
}: Props) {
  const normalizedQuery = query.trim().toLocaleLowerCase("cs")
  const rows = balances
    .filter(({ registration, paymentState, balanceMinor }) => {
      const doesMatchQuery =
        !normalizedQuery ||
        `${registration.firstName} ${registration.lastName} ${registration.variableSymbol ?? ""}`
          .toLocaleLowerCase("cs")
          .includes(normalizedQuery)
      const doesMatchStatus =
        status === "all" || (status === "owing" ? balanceMinor > 0 : paymentState === status)
      return doesMatchQuery && doesMatchStatus
    })
    .sort((a, b) => {
      const comparison = (() => {
        switch (sort) {
          case "variableSymbol":
            return (a.registration.variableSymbol ?? "").localeCompare(
              b.registration.variableSymbol ?? "",
              "cs",
            )
          case "paymentState":
            return PAYMENT_STATE_LABELS[a.paymentState].localeCompare(
              PAYMENT_STATE_LABELS[b.paymentState],
              "cs",
            )
          case "amountDue":
            return a.amountDueMinor - b.amountDueMinor
          case "paid":
            return a.paidMinor - b.paidMinor
          case "balance":
            return a.balanceMinor - b.balanceMinor
          case "participant":
            return (
              a.registration.lastName.localeCompare(b.registration.lastName, "cs") ||
              a.registration.firstName.localeCompare(b.registration.firstName, "cs")
            )
        }
      })()
      return direction === "asc" ? comparison : -comparison
    })
  const isFiltered = Boolean(normalizedQuery || status !== "all")
  const tableRef = useRef<HTMLTableElement>(null)
  const stickyHeaderRef = useRef<HTMLDivElement>(null)
  const [isStickyHeaderVisible, setIsStickyHeaderVisible] = useState(false)

  useLayoutEffect(() => {
    const table = tableRef.current
    const container = table?.parentElement
    const stickyHeader = stickyHeaderRef.current
    const header = table?.tHead
    if (!table || !container || !stickyHeader || !header) {
      setIsStickyHeaderVisible(false)
      return
    }

    const organizerBar = document.querySelector<HTMLElement>('[data-slot="organizer-bar"]')
    const content = document.createElement("div")
    content.className = "payments-sticky-header-content"
    const stickyTable = table.cloneNode(false) as HTMLTableElement
    const stickyHead = header.cloneNode(true) as HTMLTableSectionElement
    stickyTable.replaceChildren(stickyHead)
    stickyTable.setAttribute("aria-hidden", "true")
    stickyTable.inert = true
    stickyTable.querySelectorAll("button").forEach((button) => {
      button.tabIndex = -1
    })
    content.append(stickyTable)
    stickyHeader.replaceChildren(content)

    let frame: number | undefined
    let isVisibleState = false
    const measure = () => {
      const barBottom = organizerBar?.getBoundingClientRect().bottom ?? 0
      const containerRect = container.getBoundingClientRect()
      const headerRect = header.getBoundingClientRect()
      const isVisible =
        headerRect.top < barBottom &&
        headerRect.bottom > barBottom &&
        containerRect.bottom > barBottom + headerRect.height

      if (isVisible !== isVisibleState) {
        isVisibleState = isVisible
        setIsStickyHeaderVisible(isVisible)
      }

      stickyHeader.style.setProperty("--payments-sticky-top", `${barBottom}px`)
      stickyHeader.style.setProperty(
        "--payments-sticky-left",
        `${containerRect.left + container.clientLeft}px`,
      )
      stickyHeader.style.setProperty("--payments-sticky-width", `${container.clientWidth}px`)
      stickyHeader.style.setProperty("--payments-sticky-height", `${headerRect.height}px`)
      stickyHeader.style.setProperty("--payments-sticky-table-width", `${table.scrollWidth}px`)
      stickyHeader.style.setProperty("--payments-sticky-scroll-left", `${container.scrollLeft}px`)
      stickyTable.style.width = `${table.scrollWidth}px`
      Array.from(header.rows[0]?.cells ?? []).forEach((cell, index) => {
        const stickyCell = stickyHead.rows[0]?.cells.item(index)
        if (stickyCell) stickyCell.style.width = `${cell.getBoundingClientRect().width}px`
      })
    }

    const update = () => {
      if (typeof window.requestAnimationFrame !== "function") {
        measure()
        return
      }
      if (frame !== undefined) return
      frame = window.requestAnimationFrame(() => {
        frame = undefined
        measure()
      })
    }

    measure()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    container.addEventListener("scroll", update, { passive: true })
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update)
    resizeObserver?.observe(container)
    resizeObserver?.observe(table)
    resizeObserver?.observe(header)
    Array.from(header.rows[0]?.cells ?? []).forEach((cell) => resizeObserver?.observe(cell))
    if (organizerBar) resizeObserver?.observe(organizerBar)

    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      container.removeEventListener("scroll", update)
      resizeObserver?.disconnect()
      if (frame !== undefined && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(frame)
      }
      stickyHeader.replaceChildren()
    }
  }, [direction, isError, isLoading, rows.length, sort])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field className="min-w-64 flex-1 sm:max-w-sm">
          <FieldLabel htmlFor="payment-registration-search">Hledat účastníka</FieldLabel>
          <Input
            id="payment-registration-search"
            role="searchbox"
            value={query}
            placeholder="Jméno nebo variabilní symbol"
            onChange={(event) => onQueryChange(event.currentTarget.value)}
          />
        </Field>
        <Field className="w-full sm:w-auto">
          <FieldLabel htmlFor="payment-registration-status">Stav platby</FieldLabel>
          <Select
            value={status}
            onValueChange={(value) => onStatusChange(value as Filter)}
          >
            <SelectTrigger
              id="payment-registration-status"
              className="min-w-52"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["all", ...PAYMENT_FILTER_OPTIONS.map(({ value }) => value)] as Filter[]).map(
                (key) => (
                  <SelectItem
                    key={key}
                    value={key}
                  >
                    {STATUS_LABELS[key]}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </Field>
        {isFiltered ? (
          <Button
            variant="outline"
            onClick={onClear}
          >
            <IconX aria-hidden />
            Zrušit filtr
          </Button>
        ) : null}
      </div>
      {isError ? (
        <LoadError title="Platební přehled se nepodařilo načíst" />
      ) : isLoading ? (
        <LoadingBlock
          label="Načítání přihlášek"
          className="space-y-2"
        >
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </LoadingBlock>
      ) : balances.length === 0 && !isFiltered ? (
        <EmptyState
          icon={IconSearch}
          title="Zatím nejsou evidované žádné platební povinnosti"
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={IconSearch}
          title="Žádné přihlášky neodpovídají výběru"
          action={
            <Button
              variant="outline"
              onClick={onClear}
            >
              Zrušit filtr
            </Button>
          }
        />
      ) : (
        <Table
          ref={tableRef}
          containerLabel="Tabulka sald přihlášek"
        >
          <TableHeader>
            <TableRow>
              <SortableTableHead
                label="Účastník"
                direction={sort === "participant" ? direction : null}
                onSort={() =>
                  onSort(
                    "participant",
                    sort === "participant" ? (direction === "asc" ? "desc" : "asc") : "asc",
                  )
                }
              />
              <SortableTableHead
                label="Variabilní symbol"
                direction={sort === "variableSymbol" ? direction : null}
                onSort={() =>
                  onSort(
                    "variableSymbol",
                    sort === "variableSymbol" ? (direction === "asc" ? "desc" : "asc") : "asc",
                  )
                }
              />
              <SortableTableHead
                label="Stav platby"
                direction={sort === "paymentState" ? direction : null}
                onSort={() =>
                  onSort(
                    "paymentState",
                    sort === "paymentState" ? (direction === "asc" ? "desc" : "asc") : "asc",
                  )
                }
              />
              <SortableTableHead
                label="K úhradě celkem"
                className="min-w-44"
                isNumeric
                direction={sort === "amountDue" ? direction : null}
                onSort={() =>
                  onSort(
                    "amountDue",
                    sort === "amountDue" ? (direction === "asc" ? "desc" : "asc") : "asc",
                  )
                }
              />
              <SortableTableHead
                label="Zaplaceno"
                isNumeric
                direction={sort === "paid" ? direction : null}
                onSort={() =>
                  onSort("paid", sort === "paid" ? (direction === "asc" ? "desc" : "asc") : "asc")
                }
              />
              <SortableTableHead
                label="Zbývá zaplatit"
                className="min-w-44"
                isNumeric
                direction={sort === "balance" ? direction : null}
                onSort={() =>
                  onSort(
                    "balance",
                    sort === "balance" ? (direction === "asc" ? "desc" : "asc") : "asc",
                  )
                }
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ registration, ...balance }) => {
              const link = {
                organizationId,
                eventId,
                registrationId: registration.id,
                section: SECTIONS.registrationPayments,
              }
              return (
                <TableRow key={registration.id}>
                  <RegistrationNameCell
                    link={link}
                    firstName={registration.firstName}
                    lastName={registration.lastName}
                  />
                  <RegistrationCell link={link}>
                    <span className="font-mono tabular-nums">
                      {registration.variableSymbol ?? "—"}
                    </span>
                  </RegistrationCell>
                  <RegistrationCell link={link}>
                    <PaymentStateBadge state={balance.paymentState} />
                  </RegistrationCell>
                  <RegistrationCell
                    link={link}
                    isNumeric
                  >
                    <Money minor={balance.amountDueMinor} />
                  </RegistrationCell>
                  <RegistrationCell
                    link={link}
                    isNumeric
                  >
                    <Money minor={balance.paidMinor} />
                  </RegistrationCell>
                  <RegistrationCell
                    link={link}
                    isNumeric
                  >
                    <span
                      className={cn(
                        balance.balanceMinor < 0 && "text-warning",
                        balance.balanceMinor === 0 && "text-muted-foreground",
                      )}
                    >
                      {balance.balanceMinor < 0 ? "Přeplatek " : null}
                      <Money
                        minor={Math.abs(balance.balanceMinor)}
                        isEmphasised
                        emphasisWeight="semibold"
                      />
                    </span>
                  </RegistrationCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
      {createPortal(
        <div
          ref={stickyHeaderRef}
          aria-hidden="true"
          inert
          data-visible={isStickyHeaderVisible}
          className="payments-sticky-header print:hidden"
        />,
        document.body,
      )}
    </div>
  )
}
