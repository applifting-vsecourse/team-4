import { PaymentStateBadge } from "@/components/PaymentStateBadge"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { ShowcaseSection } from "@/features/design-system/components/ShowcaseSection"

const APPLICATIONS = [
  {
    id: "2027000141",
    name: "Jana Nováková",
    term: "1. turnus",
    status: <Badge variant="success">Potvrzeno</Badge>,
    payment: <PaymentStateBadge state="paid" />,
    amount: "4 500 Kč",
  },
  {
    id: "2027000142",
    name: "Maximilián Svatopluk Dvořáček-Hromádková",
    term: "1. a 2. turnus",
    status: <Badge variant="warning">Náhradník</Badge>,
    payment: <PaymentStateBadge state="overpaid" />,
    amount: "2 000 Kč",
  },
  {
    id: "2027000143",
    name: "Petr Svoboda",
    term: "2. turnus",
    status: <Badge variant="success">Potvrzeno</Badge>,
    payment: <PaymentStateBadge state="unpaid" />,
    amount: "0 Kč",
  },
]

export function TableShowcase() {
  return (
    <ShowcaseSection
      id="table"
      title="Tabulka"
      description="Záhlaví tabulky je zvýrazněné; na úzké obrazovce se tabulka posouvá uvnitř svého kontejneru, ne celá stránka."
    >
      <Table>
        <TableCaption className="sr-only">Přihlášky na Letní tábor 2027</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>VS</TableHead>
            <TableHead>Účastník</TableHead>
            <TableHead>Turnus</TableHead>
            <TableHead>Stav</TableHead>
            <TableHead>Platba</TableHead>
            <TableHead className="text-right">Zaplaceno</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {APPLICATIONS.map((application) => (
            <TableRow key={application.id}>
              <TableCell>
                <span className="font-mono">{application.id}</span>
              </TableCell>
              <TableCell>
                <span className="inline-block max-w-56 truncate align-middle font-medium">
                  {application.name}
                </span>
              </TableCell>
              <TableCell>{application.term}</TableCell>
              <TableCell>{application.status}</TableCell>
              <TableCell>{application.payment}</TableCell>
              <TableCell>
                <span className="block text-right font-mono">{application.amount}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ShowcaseSection>
  )
}
