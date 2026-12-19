import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { PlanMark } from "@/features/landing/components/PricingSection/PlanMark"
import { PLAN_FEATURES } from "@/features/landing/lib/pricing"

/** What Free and Premium include; the three paid plans share one Premium feature set. */
export function PlanComparison() {
  return (
    <Table containerLabel="Srovnání funkcí Free a Premium">
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Funkce</TableHead>
          <TableHead scope="col">
            <span className="mx-auto block w-20 text-center">Free</span>
          </TableHead>
          <TableHead scope="col">
            <span className="mx-auto block w-20 text-center">Premium</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {PLAN_FEATURES.map(({ name, isPremiumOnly }) => (
          <TableRow key={name}>
            <TableCell>
              <span className="block whitespace-normal">{name}</span>
            </TableCell>
            <TableCell>
              <PlanMark isIncluded={!isPremiumOnly} />
            </TableCell>
            <TableCell>
              <PlanMark isIncluded />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
