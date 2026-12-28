import { useEffect, useRef, useState, type ReactNode } from "react"

import { cn } from "@/lib/utils"

import { EventDemo } from "./EventDemo"
import { RegistrationsDemo } from "./RegistrationsDemo"
import { RoomsPaymentsDemo } from "./RoomsPaymentsDemo"

// The demos are the real kit with sample data, so a visitor sees what the app looks like. They
// repeat the step's text in pictures, so they are decorative (`aria-hidden` by the tour) and hold
// nothing focusable.
const STEPS: { title: string; text: string; demo: ReactNode }[] = [
  {
    title: "Založíte akci a termíny",
    text: "Tábor, kurz nebo víkend s jedním i více termíny. Kapacitu spočítáme z pokojů a lůžek a hotovou akci zveřejníte v katalogu.",
    demo: <EventDemo />,
  },
  {
    title: "Lidé se přihlásí",
    text: "Účastníci akci najdou, vyplní přihlášku a hned vědí, jestli mají místo, nebo jsou mezi náhradníky. Vy vidíte každou přihlášku i to, co čeká na rozhodnutí.",
    demo: <RegistrationsDemo />,
  },
  {
    title: "Rozdělíte pokoje a hlídáte platby",
    text: "Návrh rozdělení do pokojů vznikne z přání účastníků. Platby spárujete z výpisu a u každé přihlášky vidíte, kolik zbývá zaplatit.",
    demo: <RoomsPaymentsDemo />,
  },
]

/**
 * „Jak to funguje“ on the landing page: three steps with a product demo each. On a wide screen the
 * demo stays beside the steps (sticky) and shows the step in view; the page scrolls naturally,
 * nothing is hijacked. Below lg, or with reduced motion, every demo sits under its step, so the
 * content is complete without the interaction.
 */
export function ProductTour() {
  const [active, setActive] = useState(0)
  const steps = useRef<(HTMLLIElement | null)[]>([])

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return
    // The step crossing the middle of the viewport is the one in view.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step))
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    )
    for (const step of steps.current) if (step) observer.observe(step)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <ol className="space-y-12 lg:space-y-0">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            ref={(element) => {
              steps.current[index] = element
            }}
            data-step={index}
            className="space-y-5 lg:motion-safe:py-24"
          >
            <div className="flex items-start gap-4">
              <span
                aria-hidden
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-full font-semibold motion-safe:transition-colors",
                  index === active
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground",
                )}
              >
                {index + 1}
              </span>
              <div className="space-y-2">
                <h3 className="text-h3 text-balance">{step.title}</h3>
                <p className="max-w-prose text-muted-foreground">{step.text}</p>
              </div>
            </div>
            {/* Under the step below lg and with reduced motion; beside the steps otherwise. */}
            <div
              aria-hidden
              className="lg:motion-safe:hidden"
            >
              {step.demo}
            </div>
          </li>
        ))}
      </ol>
      <div
        aria-hidden
        className="hidden lg:motion-safe:block"
      >
        <div className="sticky top-28 grid">
          {STEPS.map((step, index) => (
            <div
              key={step.title}
              className={cn(
                "col-start-1 row-start-1 transition duration-300",
                index === active ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0",
              )}
            >
              {step.demo}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
