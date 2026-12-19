import { IconChevronDown } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import { PRICING_QUESTIONS } from "@/features/landing/lib/pricing"

/** Short answers that help choose a plan; each opens on its own. */
export function PricingFaq() {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {PRICING_QUESTIONS.map(({ id, question, answer }) => (
        <li key={id}>
          <Collapsible>
            <h3>
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="disclosureHeading"
                  size="disclosure"
                  className="group w-full justify-between"
                >
                  <span className="text-left">{question}</span>
                  <IconChevronDown
                    aria-hidden
                    className="group-data-[state=open]:rotate-180 motion-safe:transition-transform"
                  />
                </Button>
              </CollapsibleTrigger>
            </h3>
            <CollapsibleContent>
              <p className="px-3 pb-4 text-muted-foreground">{answer}</p>
            </CollapsibleContent>
          </Collapsible>
        </li>
      ))}
    </ul>
  )
}
