import { useState } from "react"
import { IconCheck, IconCopy, IconExternalLink } from "@tabler/icons-react"
import { QRCodeSVG } from "qrcode.react"

import { PageSection } from "@/components/PageSection"
import { Button } from "@/components/ui/button"

export type PaymentQrCardProps = {
  /** The web link the QR code encodes. */
  link: string
  /** Compact wording for the participant's payment card. */
  presentation?: "default" | "payment-card"
}

// Moje přihlášky → Detail přihlášky → Platba → QR / odkaz (F21-1). The QR
// encodes a web link, not a bank instruction.
export function PaymentQrCard({ link, presentation = "default" }: PaymentQrCardProps) {
  const [isCopied, setIsCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setIsCopied(true)
    } catch {
      // Clipboard permissions can prevent copying.
    }
  }

  const qr = (
    <div
      className={presentation === "payment-card" ? "space-y-3" : "flex flex-wrap items-start gap-4"}
    >
      <div className="flex size-40 shrink-0 items-center justify-center rounded-lg border border-border bg-card p-2">
        <QRCodeSVG
          value={link}
          role="img"
          aria-label={
            presentation === "payment-card"
              ? "QR kód pro otevření webové platební stránky v telefonu"
              : "QR kód s odkazem na platbu"
          }
          className="size-full"
        />
      </div>
      <div
        className={
          presentation === "payment-card"
            ? "min-w-0 space-y-3 text-sm"
            : "min-w-0 flex-1 space-y-3 text-sm"
        }
      >
        <p>
          {presentation === "payment-card"
            ? "Naskenujte QR kód a pokračujte na webové platební stránce."
            : "Naskenujte kód telefonem a na otevřené stránce zvolte, kolik chcete zaplatit."}
        </p>
        {presentation === "default" ? (
          <p className="font-mono text-xs break-all text-muted-foreground">{link}</p>
        ) : null}
        <div className={presentation === "payment-card" ? "flex min-w-0" : "flex flex-wrap gap-2"}>
          <Button
            variant="outline"
            size="sm"
            className={
              presentation === "payment-card" ? "max-w-full text-left whitespace-normal" : undefined
            }
            onClick={() => void copy()}
          >
            {isCopied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
            {isCopied ? "Odkaz zkopírován" : "Zkopírovat odkaz"}
          </Button>
          {presentation === "default" ? (
            <Button
              variant="secondary"
              size="sm"
              asChild
            >
              <a href={link}>
                <IconExternalLink aria-hidden />
                Otevřít platbu
              </a>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )

  if (presentation === "payment-card") {
    return (
      <div className="min-w-0 space-y-3">
        <p className="text-sm font-medium">Otevřít platební stránku v telefonu</p>
        {qr}
      </div>
    )
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      <PageSection title="Zaplatit QR kódem">{qr}</PageSection>
    </div>
  )
}
