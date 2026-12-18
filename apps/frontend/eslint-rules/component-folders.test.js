import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { RuleTester } from "eslint"
import { afterAll } from "vitest"

import rule from "./component-folders.js"

const srcDir = fs.mkdtempSync(path.join(os.tmpdir(), "component-folders-")) + "/src"
const components = `${srcDir}/features/demo/components`

function touch(relative) {
  const file = `${components}/${relative}`
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, "")
  return file
}

touch("Page/Page.tsx")
touch("Page/PageRow.tsx")
touch("Page/Page.test.tsx")
touch("Page/lib/pageText.ts")
touch("Page/hooks/usePage.ts")
touch("Page/Filters/Filters.tsx")
touch("Page/Filters/Facet.tsx")
touch("Loose/Item.tsx")
touch("Holder/Inner/Inner.tsx")
for (let i = 0; i < 11; i++) touch(`Crowded/Crowded${i === 0 ? "" : i}.tsx`)
touch("Crowded/Crowded.stories.tsx")
touch("Shared.tsx")
const routeFile = `${srcDir}/routes/page.tsx`

afterAll(() => fs.rmSync(path.dirname(srcDir), { recursive: true, force: true }))

const options = [{ srcDir }]
const tester = new RuleTester({
  languageOptions: { ecmaVersion: "latest", sourceType: "module" },
})

tester.run("component-folders", rule, {
  valid: [
    {
      filename: routeFile,
      options,
      code: 'import { Page } from "@/features/demo/components/Page/Page"',
    },
    {
      filename: routeFile,
      options,
      code: 'import { Shared } from "@/features/demo/components/Shared"',
    },
    {
      filename: `${components}/Page/Page.tsx`,
      options,
      code: 'import { PageRow } from "@/features/demo/components/Page/PageRow"\nimport { pageText } from "./lib/pageText"\nimport { Filters } from "@/features/demo/components/Page/Filters/Filters"',
    },
    {
      filename: `${components}/Page/Filters/Facet.tsx`,
      options,
      code: 'import { pageText } from "@/features/demo/components/Page/lib/pageText"',
    },
    {
      filename: `${components}/Page/Page.test.tsx`,
      options,
      code: 'import { usePage } from "@/features/demo/components/Page/hooks/usePage"',
    },
    { filename: `${components}/Page/lib/pageText.ts`, options, code: "export const pageText = 1" },
    {
      filename: `${components}/Crowded/Crowded.stories.tsx`,
      options,
      code: "export default {}",
    },
    {
      filename: `${components}/Crowded/Crowded.tsx`,
      options: [{ srcDir, maxComponents: 11 }],
      code: "",
    },
  ],
  invalid: [
    {
      filename: routeFile,
      options,
      code: 'import { PageRow } from "@/features/demo/components/Page/PageRow"',
      errors: [{ messageId: "privateImport" }],
    },
    {
      filename: routeFile,
      options,
      code: 'export { pageText } from "@/features/demo/components/Page/lib/pageText"',
      errors: [{ messageId: "privateImport" }],
    },
    {
      filename: `${components}/Shared.tsx`,
      options,
      code: 'import { Filters } from "./Page/Filters/Filters"',
      errors: [{ messageId: "privateImport" }],
    },
    {
      filename: `${components}/Crowded/Crowded3.tsx`,
      options,
      code: 'const load = () => import("@/features/demo/components/Page/hooks/usePage")',
      errors: [{ messageId: "tooMany" }, { messageId: "privateImport" }],
    },
    {
      filename: `${components}/Loose/Item.tsx`,
      options,
      code: "",
      errors: [{ messageId: "missingEntry" }],
    },
    {
      filename: `${components}/Holder/Inner/Inner.tsx`,
      options,
      code: "",
      errors: [{ messageId: "missingEntry" }],
    },
  ],
})
