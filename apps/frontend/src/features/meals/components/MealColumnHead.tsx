import { Button } from "@/components/ui/button"
import { TableHead } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

import type { MealCategory } from "@/features/meals/api/mealSchemas"
import { categoryAbbreviation, categoryLabel } from "@/features/meals/lib/mealCategories"

type MealColumnHeadProps = {
  column: MealCategory
  /** Several columns: the abbreviation, with the full name in a tooltip and to screen readers. */
  shouldAbbreviate: boolean
}

export function MealColumnHead({ column, shouldAbbreviate }: MealColumnHeadProps) {
  const label = categoryLabel(column)
  const abbreviation = categoryAbbreviation(column)
  return (
    <TableHead
      scope="col"
      className="min-w-24 text-right whitespace-normal"
    >
      {shouldAbbreviate ? (
        <>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="inline"
                className="print:hidden"
                aria-label={`${abbreviation}: ${label}`}
              >
                <abbr className="no-underline">{abbreviation}</abbr>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
          <span className="hidden print:inline">{abbreviation}</span>
        </>
      ) : (
        label
      )}
    </TableHead>
  )
}
