import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite"
import { expect, within } from "storybook/test"

import { MealCountsTable } from "@/features/meals/components/MealCountsTable"
import { MealLegend } from "@/features/meals/components/MealLegend"
import { makeMealOverviewMock } from "@/features/meals/fixtures/meals"

type MealTableMockArgs = {
  dayCount: number
  categoryCount: number
}

const meta = {
  title: "Components/Meals/Meal counts table",
  parameters: { layout: "padded" },
  args: { dayCount: 90, categoryCount: 16 },
  argTypes: {
    dayCount: {
      control: { type: "range", min: 1, max: 180, step: 1 },
      description: "Počet dnů v ukázkovém termínu",
    },
    categoryCount: {
      control: { type: "range", min: 1, max: 16, step: 1 },
      description: "Počet kategorií včetně jejich dietních kombinací",
    },
  },
  render: ({ dayCount, categoryCount }) => {
    const overview = makeMealOverviewMock({ dayCount, categoryCount })

    return (
      <div className="space-y-4">
        <MealCountsTable
          overview={overview}
          containerLabel="Tabulka stravování po dnech"
        />
        {categoryCount > 1 ? <MealLegend overview={overview} /> : null}
      </div>
    )
  },
} satisfies Meta<MealTableMockArgs>

export default meta

type Story = StoryObj<typeof meta>

const checksDataset = async ({ canvas, args }: StoryContext<MealTableMockArgs>) => {
  const table = await canvas.findByRole("region", { name: "Tabulka stravování po dnech" })
  await expect(within(table).getAllByRole("row")).toHaveLength(args.dayCount + 1)
  await expect(within(table).getAllByRole("columnheader")).toHaveLength(args.categoryCount + 2)
  await expect(table.querySelector<HTMLElement>('[data-slot="table-header"]')).toHaveAttribute(
    "data-variant",
    "muted",
  )
  if (args.categoryCount <= 5) {
    await expect(table.clientWidth).toBeLessThan(table.parentElement!.parentElement!.clientWidth)
  } else {
    await expect(
      Math.abs(table.clientWidth - table.parentElement!.clientWidth),
    ).toBeLessThanOrEqual(2)
  }
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
}

/** Use the Controls panel to adjust the term length and diet category set. */
export const ConfigurableDataset: Story = {
  play: checksDataset,
}

/** One basic category: the full label fits without a legend. */
export const SingleCategory: Story = {
  args: { dayCount: 14, categoryCount: 1 },
  play: checksDataset,
}

/** A regular menu with a few diet categories and combinations. */
export const SeveralCategories: Story = {
  args: { dayCount: 14, categoryCount: 5 },
  play: checksDataset,
}

/** All 16 combinations supported by the four dietary restrictions. */
export const AllDietCombinations: Story = {
  args: { dayCount: 21, categoryCount: 16 },
  play: checksDataset,
}

/** Long term and a dense diet table, useful for scrolling and sticky-column review. */
export const LongDenseTerm: Story = {
  args: { dayCount: 90, categoryCount: 16 },
  play: checksDataset,
}
