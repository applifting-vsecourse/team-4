import { http, HttpResponse } from "msw"

import { env } from "@/config/env"

import { expenseSchema, type Expense } from "@/features/economy/api/economySchemas"
import { EXPENSES, INCOME, makeEventEconomy } from "@/features/economy/fixtures/economy"

// MSW handlers for Správa akce → Ekonomika. The backend keeps the expenses in
// memory and derives the sums from them, as the server does.

const EVENT = `${env.VITE_API_URL}/organizations/:organizationId/events/:eventId`

export const economyHandlers = {
  backend: (initial: Expense[] = EXPENSES, income: typeof INCOME = INCOME) => {
    let expenses = [...initial]
    let nextId = 1000
    const submitted = new Map<string, Expense>()
    const newestFirst = () =>
      [...expenses].sort((a, b) => b.paidOn.localeCompare(a.paidOn) || b.id.localeCompare(a.id))
    return [
      http.get(`${EVENT}/economy`, () =>
        HttpResponse.json(makeEventEconomy(newestFirst(), income)),
      ),
      http.post(`${EVENT}/expenses`, async ({ request }) => {
        const { submissionKey, ...body } = (await request.json()) as Omit<Expense, "id"> & {
          submissionKey: string
        }
        const saved = submitted.get(submissionKey)
        if (saved) return HttpResponse.json(saved)
        const created = expenseSchema.parse({
          ...body,
          id: `0190c0de-0000-7000-8000-${String(nextId++).padStart(12, "0")}`,
        })
        submitted.set(submissionKey, created)
        expenses = [...expenses, created]
        return HttpResponse.json(created, { status: 201 })
      }),
      http.put(`${EVENT}/expenses/:expenseId`, async ({ request, params }) => {
        const body = (await request.json()) as Omit<Expense, "id">
        const changed = expenseSchema.parse({ ...body, id: params.expenseId })
        expenses = expenses.map((expense) => (expense.id === changed.id ? changed : expense))
        return HttpResponse.json(changed)
      }),
      http.delete(`${EVENT}/expenses/:expenseId`, ({ params }) => {
        expenses = expenses.filter((expense) => expense.id !== params.expenseId)
        return new HttpResponse(null, { status: 204 })
      }),
    ]
  },
}
