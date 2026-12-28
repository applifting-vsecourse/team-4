import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"

import { termEvaluationSchema } from "@/features/accommodation/api/evaluationSchemas"
import { TermQueues } from "@/features/accommodation/components/TermEvaluationSection/TermEvaluation/TermQueues"
import { makeTermEvaluation } from "@/features/accommodation/fixtures/evaluation"
import { toQueues } from "@/features/accommodation/lib/evaluationView"

const baseEvaluation = makeTermEvaluation()
const countRows = [
  ...Array.from({ length: 12 }, (_, index) => ({
    ...baseEvaluation.order[0]!,
    registrationId: `0190c0de-0000-7000-8000-${String(index + 1).padStart(12, "0")}`,
    position: index + 1,
    status: "pending" as const,
    effectiveValue: "female",
    result: index === 11 ? ("unsuitable" as const) : ("suitable" as const),
    reason: index === 11 ? ("A" as const) : undefined,
  })),
  ...Array.from({ length: 10 }, (_, index) => ({
    ...baseEvaluation.order[0]!,
    registrationId: `0190c0de-0000-7000-8000-${String(index + 101).padStart(12, "0")}`,
    position: index + 13,
    status: "waitlisted" as const,
    effectiveValue: "female",
    result: "suitable" as const,
  })),
  ...Array.from({ length: 1 }, (_, index) => ({
    ...baseEvaluation.order[1]!,
    registrationId: `0190c0de-0000-7000-8000-${String(index + 201).padStart(12, "0")}`,
    position: index + 23,
    status: "pending" as const,
    effectiveValue: "male",
    result: "suitable" as const,
  })),
  ...Array.from({ length: 2 }, (_, index) => ({
    ...baseEvaluation.order[1]!,
    registrationId: `0190c0de-0000-7000-8000-${String(index + 301).padStart(12, "0")}`,
    position: index + 24,
    status: "waitlisted" as const,
    effectiveValue: "male",
    result: "suitable" as const,
  })),
  ...Array.from({ length: 2 }, (_, index) => ({
    ...baseEvaluation.order[2]!,
    registrationId: `0190c0de-0000-7000-8000-${String(index + 401).padStart(12, "0")}`,
    position: index + 26,
    status: "pending" as const,
    effectiveValue: null,
    result: "manual" as const,
    reason: "R" as const,
  })),
]

const evaluation = termEvaluationSchema.parse({
  ...baseEvaluation,
  capacity: {
    ...baseEvaluation.capacity,
    baseBeds: 27,
    pending: 15,
    waitlisted: 12,
    proposal: { suitable: 24, unsuitable: 1, manual: 2, baseUsed: 27, extraUsed: 0 },
  },
  queues: [
    { value: "female", pending: 12, waitlisted: 10, suitable: 21, unsuitable: 1 },
    { value: "male", pending: 1, waitlisted: 2, suitable: 3, unsuitable: 0 },
  ],
  order: countRows,
})
const queues = toQueues(evaluation)

function textRight(element: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect().right
}

const meta = {
  title: "Components/Accommodation/Term queues",
  component: TermQueues,
  args: { queues, manualCount: 2, hasProposal: true },
  parameters: { layout: "padded" },
} satisfies Meta<typeof TermQueues>

export default meta
type Story = StoryObj<typeof meta>

export const QueueCounts: Story = {
  play: async ({ canvas }) => {
    const table = canvas.getByRole("table")
    const female = canvas.getByRole("row", { name: /Žena/ })
    const male = canvas.getByRole("row", { name: /Muž/ })
    const manual = canvas.getByRole("row", { name: /Ruční určení/ })
    const columns = ["Čekají na rozhodnutí", "Náhradníci", "Navržení k přijetí", "Neubytovatelní"]

    const expectedCounts = [
      { row: female, counts: ["12", "10", "21", "1"] },
      { row: male, counts: ["1", "2", "3", "0"] },
    ]
    for (const { row, counts } of expectedCounts) {
      for (const [index, count] of counts.entries()) {
        await expect(withinCell(row, index + 1).textContent?.trim()).toBe(count)
      }
    }
    await expect(withinCell(manual, 1).textContent?.trim()).toBe("2")

    for (let index = 0; index < columns.length; index += 1) {
      const heading = canvas.getByRole("columnheader", { name: columns[index]! })
      for (const { row } of expectedCounts) {
        const value = withinCell(row, index + 1).querySelector("span") as HTMLElement
        const numericStyle = getComputedStyle(value)
        await expect(numericStyle.fontFamily).toContain("DM Sans")
        await expect(numericStyle.fontVariantNumeric).toContain("tabular-nums")
        await expect(Math.abs(textRight(value) - textRight(heading))).toBeLessThanOrEqual(1)
      }
    }
    await expect(table).toBeVisible()
  },
}

function withinCell(row: HTMLElement, index: number) {
  const cell = row.querySelectorAll("td")[index]
  if (!cell) throw new Error(`Missing cell ${index} in ${row.textContent}`)
  return cell
}

export const QueueCountsDark: Story = {
  globals: { theme: "dark" },
  play: QueueCounts.play,
}

export const QueueCountsNarrow: Story = {
  globals: { viewport: { value: "organizer1024", isRotated: false } },
  play: async (context) => {
    await QueueCounts.play!(context)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    )
  },
}
