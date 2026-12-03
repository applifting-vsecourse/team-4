import { IconFileSpreadsheet } from "@tabler/icons-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { downloadFile } from "@/lib/download"

import type { MealOverview } from "@/features/meals/api/mealSchemas"
import { MEAL_CSV_TYPE, mealCsv, mealCsvFileName } from "@/features/meals/lib/mealCsv"

type MealsCsvExportButtonProps = {
  overview: MealOverview
  eventName: string
  /** While another term loads, the shown counts are not the selected term's. */
  isDisabled?: boolean
}

// Saves the counts on screen as CSV for the kitchen or a spreadsheet.
export function MealsCsvExportButton({
  overview,
  eventName,
  isDisabled,
}: MealsCsvExportButtonProps) {
  const exportCsv = () => {
    const fileName = mealCsvFileName(overview, eventName)
    try {
      downloadFile(mealCsv(overview, eventName), fileName, MEAL_CSV_TYPE)
      toast.success(`Soubor ${fileName} se stahuje.`)
    } catch {
      toast.error("CSV se nepodařilo vytvořit.", {
        action: { label: "Zkusit znovu", onClick: exportCsv },
      })
    }
  }

  return (
    <Button
      variant="outline"
      disabled={isDisabled}
      onClick={exportCsv}
    >
      <IconFileSpreadsheet aria-hidden="true" />
      Exportovat CSV
    </Button>
  )
}
