import type { Meta, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"

import { apiError, apiUrl } from "@/screens/msw"
import { eventUrl, organizerBackend, screenMeta } from "@/screens/screenMeta"
import { openDialog, showsText, submitDialog } from "@/screens/steps"

import { type RegistrationDetail } from "@/features/registrations/api/eventRegistrationSchemas"
import { makeRegistrationDetail } from "@/features/registrations/fixtures/registrations"

const DETAIL = "/organizations/:organizationId/events/:eventId/registrations/:registrationId"
const TIMEOUT = { timeout: 5000 }

const PAYMENT = {
  id: "0190c0de-0000-7000-8000-000000000501",
  receivedOn: "2027-03-05",
  amountMinor: 200_000,
  source: "organizer" as const,
}
const REFUND = {
  id: "0190c0de-0000-7000-8000-000000000601",
  refundedOn: "2026-11-18",
  amountMinor: 50_000,
  note: "Nemoc",
}

/** The detail as the server derives it: paid is the received money minus the refunds. */
const detailWith = (
  payments: RegistrationDetail["payments"],
  refunds: RegistrationDetail["refunds"],
): RegistrationDetail => {
  const received = payments.reduce((sum, payment) => sum + payment.amountMinor, 0)
  const refunded = refunds.reduce((sum, refund) => sum + refund.amountMinor, 0)
  const paidMinor = received - refunded
  return makeRegistrationDetail({
    payments,
    refunds,
    paidMinor,
    refundedMinor: refunded,
    balanceMinor: 450_000 - paidMinor,
    paymentState: paidMinor === 0 ? "unpaid" : "partial",
  })
}

/** An in-memory backend: recording, correcting and removing change the refunds the detail shows. */
const refundBackend = (
  payments: RegistrationDetail["payments"] = [PAYMENT],
  initial: RegistrationDetail["refunds"] = [REFUND],
) => {
  let refunds = [...initial]
  return [
    http.get(apiUrl(DETAIL), () => HttpResponse.json(detailWith(payments, refunds))),
    http.post(apiUrl(`${DETAIL}/refunds`), async ({ request }) => {
      const body = (await request.json()) as Omit<(typeof refunds)[number], "id">
      refunds = [
        ...refunds,
        { id: "0190c0de-0000-7000-8000-000000000602", ...body, note: body.note },
      ]
      return HttpResponse.json(detailWith(payments, refunds), { status: 201 })
    }),
    http.put(apiUrl(`${DETAIL}/refunds/:refundId`), async ({ request, params }) => {
      const body = (await request.json()) as Omit<(typeof refunds)[number], "id">
      refunds = refunds.map((refund) =>
        refund.id === params.refundId ? { ...refund, ...body } : refund,
      )
      return HttpResponse.json(detailWith(payments, refunds))
    }),
    http.delete(apiUrl(`${DETAIL}/refunds/:refundId`), ({ params }) => {
      refunds = refunds.filter((refund) => refund.id !== params.refundId)
      return HttpResponse.json(detailWith(payments, refunds))
    }),
  ]
}

const meta = {
  title: "Screens/Event/RegistrationRefunds",
  ...screenMeta,
  args: { url: eventUrl(`/registrations/${makeRegistrationDetail().id}#platby`) },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/** The refund is listed apart from the received payment, which stays. */
export const RefundListed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...refundBackend())
  },
  play: async ({ canvas }) => {
    const refunds = await canvas.findByRole("region", { name: "Tabulka vratek" }, TIMEOUT)
    await expect(within(refunds).getByText("500 Kč")).toBeVisible()
    await expect(within(refunds).getByText("Nemoc")).toBeVisible()
    await expect(
      within(canvas.getByRole("region", { name: "Tabulka přijatých plateb" })).getByText(
        "2 000 Kč",
      ),
    ).toBeVisible()
  },
}

/** Recording a refund within the received amount; the dialog closes and the list shows it. */
export const RecordRefund: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...refundBackend([PAYMENT], []))
  },
  play: async ({ canvas }) => {
    await showsText("Zatím nebyla zaznamenána žádná vratka.")
    const dialog = await openDialog(canvas, "Zaznamenat vratku", "Zaznamenat vratku")
    await within(dialog).findByText("Lze vrátit nejvýše 2 000 Kč.")
    await submitDialog(dialog, "Uložit vratku")
    await within(dialog).findByText("Zadejte částku.")
    await userEvent.type(within(dialog).getByLabelText("Vrácená částka (Kč)"), "300")
    await submitDialog(dialog, "Uložit vratku")
    await showsText("Vratka 300 Kč zaznamenána")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), TIMEOUT)
    await expect(
      within(await canvas.findByRole("region", { name: "Tabulka vratek" }, TIMEOUT)).getByText(
        "300 Kč",
      ),
    ).toBeVisible()
  },
}

/** A refund above what the payments hold is refused at the amount and keeps the dialog. */
export const RefundExceedsPayments: Story = {
  beforeEach: ({ msw }) => {
    msw.use(
      http.post(apiUrl(`${DETAIL}/refunds`), () =>
        apiError(409, { code: "refund_exceeds_payments" }),
      ),
      ...refundBackend(),
    )
  },
  play: async ({ canvas }) => {
    const dialog = await openDialog(canvas, "Zaznamenat vratku", "Zaznamenat vratku")
    await userEvent.type(within(dialog).getByLabelText("Vrácená částka (Kč)"), "1500")
    await submitDialog(dialog, "Uložit vratku")
    await within(dialog).findByText(/Vratka nesmí být vyšší/)
    await expect(within(dialog).getByLabelText("Vrácená částka (Kč)")).toHaveValue("1500")
  },
}

/** A correction opens with the stored values; removing asks first and says only the record goes. */
export const CorrectAndRemove: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...refundBackend())
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /Upravit vratku/ }, TIMEOUT))
    const dialog = await screen.findByRole("dialog", { name: "Upravit vratku" }, TIMEOUT)
    await expect(within(dialog).getByLabelText("Vrácená částka (Kč)")).toHaveValue("500")
    await userEvent.clear(within(dialog).getByLabelText("Vrácená částka (Kč)"))
    await userEvent.type(within(dialog).getByLabelText("Vrácená částka (Kč)"), "700")
    await submitDialog(dialog, "Uložit vratku")
    await showsText("Vratka 700 Kč upravena")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), TIMEOUT)

    await userEvent.click(await canvas.findByRole("button", { name: /Odstranit vratku/ }))
    const confirm = await screen.findByRole("dialog", {}, TIMEOUT)
    await within(confirm).findByText(/Odstraní se jen záznam/)
    await submitDialog(confirm, "Odstranit")
    await showsText("Zatím nebyla zaznamenána žádná vratka.")
  },
}

/** Without a received payment there is nothing to refund, and the screen says so. */
export const NoPaymentToRefund: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...refundBackend([], []))
  },
  play: async ({ canvas }) => {
    await showsText("Bez přijaté platby nelze evidovat vratku.")
    await expect(canvas.getByRole("button", { name: "Zaznamenat vratku" })).toBeDisabled()
  },
}
