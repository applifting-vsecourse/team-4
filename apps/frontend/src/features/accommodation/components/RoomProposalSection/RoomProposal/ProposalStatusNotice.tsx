import { Notice } from "@/components/Notice"

import type { RoomProposalProps } from "@/features/accommodation/components/RoomProposalSection/RoomProposal/RoomProposal"

export function ProposalStatusNotice({
  status,
  mode,
  hasLayout,
  isShownStale,
}: Pick<RoomProposalProps, "status" | "mode" | "isShownStale"> & { hasLayout: boolean }) {
  const retryLabel = isShownStale ? "Vytvořit nový návrh" : "Navrhnout pokoje"
  switch (status) {
    case "applied":
      return (
        <Notice
          tone="success"
          title="Návrh je použitý"
        >
          {mode === "automatic"
            ? "Uložené rozdělení odpovídá tomuto návrhu. Automatický návrh se za chvíli spustí znovu a může navrhnout další úpravy."
            : "Uložené rozdělení odpovídá tomuto návrhu. Po další změně podkladů bude neaktuální."}
        </Notice>
      )
    case "stale":
      return (
        <Notice
          tone="warning"
          title="Podklady se od návrhu změnily"
        >
          {mode === "automatic"
            ? "Nový návrh vznikne automaticky; můžete ho vytvořit hned tlačítkem Vytvořit nový návrh."
            : "Nový návrh spustíte tlačítkem Vytvořit nový návrh."}
        </Notice>
      )
    case "failed":
    case "timeout":
      // The proposal action above is the retry.
      return (
        <Notice
          tone="error"
          title={
            status === "failed"
              ? `Návrh pokojů se nezdařil. Zkuste to znovu tlačítkem ${retryLabel}.`
              : `Návrh pokojů nedoběhl v časovém limitu. Zkuste to znovu tlačítkem ${retryLabel}.`
          }
        >
          {hasLayout
            ? isShownStale
              ? "Níže je poslední dokončený návrh; podklady se od něj změnily."
              : "Níže je poslední dokončený návrh."
            : null}
        </Notice>
      )
    case "none":
      return (
        <Notice
          tone="info"
          title="Termín zatím nemá návrh pokojů"
        >
          {mode === "automatic"
            ? "Návrh vznikne automaticky po změně podkladů; můžete ho vytvořit hned tlačítkem Navrhnout pokoje."
            : "Vytvořte návrh tlačítkem Navrhnout pokoje."}
        </Notice>
      )
    default:
      return null
  }
}
