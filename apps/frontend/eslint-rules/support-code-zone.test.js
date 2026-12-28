import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { RuleTester } from "eslint"
import importPlugin from "eslint-plugin-import"
import tseslint from "typescript-eslint"
import { afterAll } from "vitest"

import { supportCodeZone } from "./support-code-zone.js"

// The real path: the resolver returns it, and the zone globs must match it.
const appDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "support-code-zone-")))
const page = `${appDir}/src/features/demo/components/Page`

function touch(relative) {
  const file = `${appDir}/${relative}`
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, "")
  return file
}

touch("src/components/Badge.tsx")
touch("src/lib/format.ts")
touch("src/features/demo/components/Page/Page.tsx")
touch("src/features/demo/components/Page/lib/pageText.ts")
touch("src/features/demo/components/Page/hooks/usePage.ts")
touch("src/features/demo/components/Page/hooks/useTheme.tsx")
touch("src/features/demo/lib/model.ts")
// The resolver reads imports from the linted file's real folder.
touch("src/features/demo/api/schemas.ts")
touch("src/hooks/useBadge.ts")

afterAll(() => fs.rmSync(appDir, { recursive: true, force: true }))

const options = [{ basePath: appDir, zones: [supportCodeZone] }]
const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, ecmaVersion: "latest", sourceType: "module" },
  settings: { "import/resolver": { node: { extensions: [".ts", ".tsx"] } } },
})
const error = (importPath) => [
  {
    message: `Unexpected path "${importPath}" imported in restricted zone. ${supportCodeZone.message}`,
  },
]

tester.run("support-code-zone", importPlugin.rules["no-restricted-paths"], {
  valid: [
    {
      filename: `${page}/Page.tsx`,
      options,
      code: 'import { Badge } from "../../../../../components/Badge"\nimport { pageText } from "./lib/pageText"',
    },
    {
      filename: `${page}/lib/pageText.ts`,
      options,
      code: 'import { type Model } from "../../../lib/model"\nimport { format } from "../../../../../lib/format"',
    },
    {
      filename: `${page}/hooks/usePage.ts`,
      options,
      code: 'import { useTheme } from "./useTheme"\nimport { pageText } from "../lib/pageText"',
    },
  ],
  invalid: [
    {
      filename: `${page}/lib/pageText.ts`,
      options,
      code: 'import { type PageProps } from "../Page"',
      errors: error("../Page"),
    },
    {
      filename: `${page}/hooks/usePage.ts`,
      options,
      code: 'import { isOpen } from "../Page"',
      errors: error("../Page"),
    },
    {
      filename: `${appDir}/src/features/demo/lib/model.ts`,
      options,
      code: 'export { type BadgeProps } from "../../../components/Badge"',
      errors: error("../../../components/Badge"),
    },
    {
      filename: `${appDir}/src/features/demo/api/schemas.ts`,
      options,
      code: 'import { Page } from "../components/Page/Page"',
      errors: error("../components/Page/Page"),
    },
    {
      filename: `${appDir}/src/hooks/useBadge.ts`,
      options,
      code: 'import type { BadgeProps } from "../components/Badge"',
      errors: error("../components/Badge"),
    },
  ],
})
