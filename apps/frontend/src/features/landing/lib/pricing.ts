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
    lines: ["3 akce celkem", "Do 25 účastníků na akci"],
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
    id: "free",
    question: "Jak se počítají limity ve Free?",
    answer:
      "Free má celkem 3 akce za dobu existence organizace, každou s nejvýše 25 potvrzenými účastníky napříč termíny. Akce se započítá už vytvořením, i jako koncept, a smazáním se nevrací.",
  },
  {
    id: "predplatne",
    question: "Na co se vztahuje předplatné?",
    answer:
      "Na všechny akce organizace po dobu měsíčního nebo ročního předplatného. Obě mají stejné funkce Premium.",
  },
  {
    id: "konec",
    question: "Co se stane po skončení předplatného?",
    answer:
      "Organizace se vrací k tarifu Free. Akce, data i potvrzené účasti zůstanou a po nové aktivaci jsou uložená data znovu dostupná.",
  },
]
