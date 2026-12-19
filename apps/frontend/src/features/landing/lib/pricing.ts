export type PricingPlan = {
  id: string
  name: string
  /** The figure the plan is read by, with its unit directly after it. */
  price: string
  unit: string
  /** One or two short lines that finish the price: who pays, what it covers. */
  lines: string[]
  isHighlighted?: boolean
  /** A claim that the prices themselves prove, shown on the top edge of the card. */
  badge?: string
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    price: "0 Kč",
    unit: "",
    lines: ["3 akce za 12 měsíců", "Do 25 účastníků na akci"],
  },
  {
    id: "monthly",
    name: "Premium měsíčně",
    price: "399 Kč",
    unit: "/ měsíc",
    lines: ["za organizaci"],
  },
  {
    id: "yearly",
    name: "Premium ročně",
    price: "133,25 Kč",
    unit: "/ měsíc",
    lines: ["1 599 Kč za rok, platba předem"],
    isHighlighted: true,
    badge: "O 67 % levnější než měsíčně",
  },
  {
    id: "event",
    name: "Premium pro jednu akci",
    price: "20 Kč",
    unit: "/ účastník",
    lines: ["za akci"],
  },
]

export type PlanFeature = { name: string; isPremiumOnly: boolean }

export const PLAN_FEATURES: PlanFeature[] = [
  { name: "Akce a přihlášky", isPremiumOnly: false },
  { name: "Platby a vratky účastníků", isPremiumOnly: false },
  { name: "Ruční správa pokojů", isPremiumOnly: false },
  { name: "Doprava a strava u přihlášky", isPremiumOnly: false },
  { name: "Návrhy pokojů", isPremiumOnly: true },
  { name: "Dopravní seznamy a tisk", isPremiumOnly: true },
  { name: "Výstupy pro kuchyň", isPremiumOnly: true },
  { name: "Ekonomika a výdaje", isPremiumOnly: true },
]

export type PricingQuestion = { id: string; question: string; answer: string }

export const PRICING_QUESTIONS: PricingQuestion[] = [
  {
    id: "poplatek",
    question: "Kdy vzniká poplatek za účastníka?",
    answer: "Při začátku prvního potvrzeného termínu akce. Platí organizátor, ne účastník.",
  },
  {
    id: "free",
    question: "Jak se počítá limit ve Free?",
    answer:
      "Akce se započítá vytvořením a místo se uvolní po 12 měsících. Limit 25 účastníků platí pro všechny termíny akce dohromady.",
  },
  {
    id: "konec",
    question: "Co se stane po skončení předplatného?",
    answer:
      "Data zůstanou a organizace se vrací k tarifu Free. Premium pro jednu akci u ní zůstává napořád.",
  },
]
