import { useQuery } from "@tanstack/react-query"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"

import { qrPaymentPageQueryOptions } from "@/features/registrations/api/qrPaymentQueryOptions"
import {
  QrPaymentFlow,
  type QrPaymentProps,
} from "@/features/registrations/components/QrPayment/QrPaymentFlow"

// The page opened from the QR with the way back to the registration. The detail
// asks for a magic link when the visitor has no session, so the payment link
// itself still opens nothing private.
export function QrPayment({ token }: QrPaymentProps) {
  // The same query as the flow below: one request, shared through the cache.
  const { data: page } = useQuery(qrPaymentPageQueryOptions(token))

  return (
    <div className="space-y-6">
      {page ? (
        <BackLink
          to={ROUTES.myRegistration}
          params={{ registrationId: page.registrationId }}
        >
          Zpět na přihlášku
        </BackLink>
      ) : null}
      <QrPaymentFlow token={token} />
    </div>
  )
}
