export type PricingPlan = {
  id: string
  name: string
  /** The figure the plan is read by, with its unit directly after it. */
  price: string
  unit: string
  /** Who the price is charged to: an organization or a single event. */
  scope: string
  /** A smaller conversion shown under the price, never the amount that is paid. */
  conversion?: string
  details: string[]
}

export const ORGANIZATION_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    price: "0 Kč",
    unit: "",
    scope: "3 akce za 12 měsíců",
    details: ["Do 25 potvrzených účastníků na akci."],
  },
  {
    id: "monthly",
    name: "Premium měsíčně",
    price: "399 Kč",
    unit: "/ měsíc",
    scope: "za organizaci",
    details: ["Premium funkce pro všechny akce organizace po dobu předplatného."],
  },
  {
    id: "yearly",
    name: "Premium ročně",
    price: "1 599 Kč",
    unit: "/ rok",
    scope: "za organizaci, platba předem",
    conversion: "133,25 Kč / měsíc",
    details: [],
  },
]

export const EVENT_PLAN: PricingPlan = {
  id: "event",
  name: "Premium pro jednu akci",
  price: "20 Kč",
  unit: "/ účastník za akci",
  scope: "za započteného účastníka",
  details: ["Poplatek vznikne, když začne první potvrzený termín akce."],
}

export type PlanFeature = { name: string; isPremiumOnly: boolean }

export const PLAN_FEATURES: PlanFeature[] = [
  { name: "Základní správa akcí a přihlášek v mezích tarifu", isPremiumOnly: false },
  { name: "Účastnické platby a provedené vratky včetně oprav", isPremiumOnly: false },
  { name: "Ruční správa pokojů", isPremiumOnly: false },
  { name: "Údaje o dopravě a stravě u přihlášky", isPremiumOnly: false },
  { name: "Algoritmické návrhy pokojů, i ručně spuštěné", isPremiumOnly: true },
  { name: "Dopravní seznamy a tisk", isPremiumOnly: true },
  { name: "Denní přehledy a výstupy pro kuchyň", isPremiumOnly: true },
  { name: "Ekonomika se správou provozních výdajů", isPremiumOnly: true },
]

export type PricingQuestion = { id: string; question: string; answer: string }

export const PRICING_QUESTIONS: PricingQuestion[] = [
  {
    id: "poplatek",
    question: "Kdy vzniká poplatek za účastníka?",
    answer:
      "Při začátku prvního potvrzeného termínu akce. Platí organizátor, účastník akc.io nic nepřidává.",
  },
  {
    id: "konec",
    question: "Co se stane po skončení předplatného?",
    answer:
      "Vaše data zůstanou zachována a organizace se vrací k tarifu Free. Premium pro jednu akci zůstává u své akce bez časového omezení, i po jejím skončení.",
  },
  {
    id: "free",
    question: "Jak se počítá limit akcí ve Free?",
    answer:
      "Akce se započítá už jejím vytvořením, včetně konceptu, a místo se uvolní po uplynutí 12 měsíců. Smazání ani zrušení akce započtení nevrací.",
  },
  {
    id: "premium",
    question: "Na které akce se vztahuje Premium?",
    answer:
      "Měsíční a roční předplatné platí pro akce organizace po dobu předplatného. Varianta pro jednu akci odemyká jen akci, kterou vyberete.",
  },
]
