import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ROUTES } from "@/app/routes"

import { EventNavigation } from "@/features/events/components/EventNavigation"

beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  )
})

async function renderNavigation() {
  const root = createRootRoute({ component: Outlet })
  const routes = [
    ROUTES.event,
    ROUTES.eventSettings,
    ROUTES.eventRooms,
    ROUTES.eventProgramme,
    ROUTES.eventPayments,
    ROUTES.editEvent,
    ROUTES.eventRegistrations,
    ROUTES.registration,
  ].map((path) =>
    createRoute({
      getParentRoute: () => root,
      path,
      component: () => (
        <EventNavigation
          organizationId="org-a"
          eventId="event-a"
        />
      ),
    }),
  )
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ["/organizations/org-a/events/event-a"] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await screen.findByRole("link", { name: "Nastavení" })
  return router
}

describe("EventNavigation", () => {
  it("opens settings, registrations, payments, rooms and the programme within the selected organization and event", async () => {
    const router = await renderNavigation()
    await userEvent.click(screen.getByRole("link", { name: "Nastavení" }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/organizations/org-a/events/event-a/settings"),
    )
    await userEvent.click(screen.getByRole("link", { name: "Přihlášky" }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        "/organizations/org-a/events/event-a/registrations",
      ),
    )
    await userEvent.click(screen.getByRole("link", { name: "Platby" }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/organizations/org-a/events/event-a/payments"),
    )
    await userEvent.click(screen.getByRole("link", { name: "Ubytování" }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/organizations/org-a/events/event-a/rooms"),
    )
    await userEvent.click(screen.getByRole("link", { name: "Program" }))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/organizations/org-a/events/event-a/programme"),
    )
  })

  it("lists the sections in the bar's order, settings last", async () => {
    await renderNavigation()
    const navigation = screen.getByRole("navigation", { name: "Navigace organizace a akce" })
    expect(
      within(navigation)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      "Přehled",
      "Přihlášky",
      "Platby",
      "Ubytování",
      "Stravování",
      "Program",
      "KomunikacePřipravujeme",
      "Nastavení",
    ])
  })

  it("shows unfinished destinations as plain items instead of links", async () => {
    await renderNavigation()
    for (const name of ["Komunikace"]) {
      const item = screen.getByText(name).closest("li")!
      expect(within(item).getByText("Připravujeme")).toBeInTheDocument()
      expect(within(item).queryByRole("link")).not.toBeInTheDocument()
      expect(within(item).queryByRole("button")).not.toBeInTheDocument()
    }
  })

  it("marks only the current event section as the current page and follows browser history", async () => {
    const router = await renderNavigation()
    expect(screen.getByRole("link", { name: "Přehled" })).toHaveAttribute("aria-current", "page")
    await userEvent.click(screen.getByRole("link", { name: "Nastavení" }))
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Nastavení" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    )
    expect(screen.getByRole("link", { name: "Přehled" })).not.toHaveAttribute("aria-current")
    router.history.back()
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Přehled" })).toHaveAttribute("aria-current", "page"),
    )
  })

  it("keeps Přihlášky current on the detail of one registration", async () => {
    const router = await renderNavigation()
    await router.navigate({
      to: ROUTES.registration,
      params: { organizationId: "org-a", eventId: "event-a", registrationId: "registration-a" },
    })
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Přihlášky" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    )
    expect(screen.getByRole("link", { name: "Přehled" })).not.toHaveAttribute("aria-current")
  })
})
