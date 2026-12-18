import { useEffect, useState } from "react"

import { SECTIONS } from "@/app/routes"
import { HorizontalOverflowViewport } from "@/components/HorizontalOverflowViewport"
import { Button } from "@/components/ui/button"

// The parts of a long form at a glance: a participant jumps to the one to change instead of
// scrolling through the others.
export function PartLinks({ hasQuestions }: { hasQuestions: boolean }) {
  const [activeHash, setActiveHash] = useState<string>(SECTIONS.changeContact)
  useEffect(() => {
    const hash = window.location.hash.slice(1)
    if (!hash) return
    requestAnimationFrame(() => {
      document.getElementById(hash)?.scrollIntoView({ block: "start" })
    })
  }, [])
  useEffect(() => {
    const ids = [
      SECTIONS.changeContact,
      ...(hasQuestions ? [SECTIONS.changeQuestions] : []),
      SECTIONS.changeTerms,
      SECTIONS.changeAccommodation,
      SECTIONS.changeNeeds,
    ]
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (visible) setActiveHash(visible.target.id)
      },
      { rootMargin: "-120px 0px -65% 0px" },
    )
    ids.forEach((id) => {
      const section = document.getElementById(id)
      if (section) observer.observe(section)
    })
    return () => observer.disconnect()
  }, [hasQuestions])
  const parts = [
    { hash: SECTIONS.changeContact, label: "Osobní údaje" },
    ...(hasQuestions ? [{ hash: SECTIONS.changeQuestions, label: "Otázky pořadatele" }] : []),
    { hash: SECTIONS.changeTerms, label: "Termíny" },
    { hash: SECTIONS.changeAccommodation, label: "Ubytování a spolubydlící" },
    { hash: SECTIONS.changeNeeds, label: "Doprava, strava a zdraví" },
  ]
  return (
    <nav
      aria-label="Části přihlášky"
      className="sticky top-18 z-30 bg-background/95 py-2 backdrop-blur"
    >
      <HorizontalOverflowViewport>
        <ul className="flex min-w-max gap-2">
          {parts.map((part) => (
            <li
              key={part.hash}
              className="shrink-0"
            >
              <Button
                asChild
                variant={activeHash === part.hash ? "secondary" : "outline"}
                size="sm"
              >
                {/* A jump within the page: a router link would mark every part as the current page. */}
                <a
                  href={`#${part.hash}`}
                  aria-current={activeHash === part.hash ? "location" : undefined}
                >
                  {part.label}
                </a>
              </Button>
            </li>
          ))}
        </ul>
      </HorizontalOverflowViewport>
    </nav>
  )
}
