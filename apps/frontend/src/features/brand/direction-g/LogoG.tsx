// Brand → Směr G → Logo (S5-T03-1, POC). Design only: the monogram „a.“ and the wordmark as they
// appear in the app, on the page and in the dark top bar, and the monogram alone as the app icon
// from a large tile down to a favicon.
import { BrandMark, MonogramMark } from "@/components/BrandMark"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

// Font sizes the monogram follows: about 130, 86, 58, 29 and 16 px.
const ICON_SIZES = [
  { label: "Velká dlaždice", className: "text-7xl" },
  { label: "Ikona aplikace", className: "text-5xl" },
  { label: "Záložka na ploše", className: "text-3xl" },
  { label: "Hlavička", className: "text-base" },
  { label: "Favicona", className: "text-xs" },
]

export function LogoG() {
  return (
    <div className="min-h-svh space-y-6 bg-background p-8 text-foreground">
      <h1 className="text-4xl">Logo</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Na stránce</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center gap-10">
              <BrandMark
                mark="monogram"
                isLarge
              />
              <BrandMark mark="monogram" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>V horní liště</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center gap-10 rounded-xl bg-sidebar px-5 py-4 text-sidebar-foreground">
              <BrandMark
                mark="monogram"
                isLarge
              />
              <BrandMark mark="monogram" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Monogram</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-wrap items-end gap-10">
            {ICON_SIZES.map((size) => (
              <li
                key={size.label}
                className="flex flex-col items-start gap-3"
              >
                <span className={size.className}>
                  <MonogramMark />
                </span>
                <span className="text-sm text-muted-foreground">{size.label}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
