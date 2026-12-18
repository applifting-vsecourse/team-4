import fs from "node:fs"
import path from "node:path"

// Folders inside a component folder that hold its private code, not components.
const SUPPORT_FOLDERS = new Set(["hooks", "lib"])
const COMPONENTS_ROOT = /^(.*\/src\/features\/[^/]+\/components)(?:\/(.*))?$/

const toPosix = (file) => file.split(path.sep).join("/")

// The source root and the linted file must share one spelling of their path:
// symlinked checkouts (/tmp vs /private/tmp) and editors that lower-case the
// Windows drive letter would otherwise make every `@/` import look foreign.
function canonical(file) {
  let resolved = file
  try {
    resolved = fs.realpathSync.native(file)
  } catch {
    try {
      resolved = path.join(fs.realpathSync.native(path.dirname(file)), path.basename(file))
    } catch {
      // A file ESLint reads from stdin may not exist; its given path stays.
    }
  }
  const posix = toPosix(resolved)
  return process.platform === "win32" ? posix.toLowerCase() : posix
}

const isComponentFile = (name) => name.endsWith(".tsx") && !/\.(test|stories)\.tsx$/.test(name)

const stripExtension = (file) => file.replace(/\.(tsx?|jsx?)$/, "")

/**
 * Splits a path under `src/features/<feature>/components` into the components
 * root and the component folders that contain it, outermost first. Folders
 * below `hooks/` or `lib/` are support code of their owner, not components.
 */
function componentFoldersOf(dir) {
  const match = COMPONENTS_ROOT.exec(dir)
  if (!match) return null
  const root = match[1]
  const folders = []
  let current = root
  for (const segment of (match[2] ?? "").split("/").filter(Boolean)) {
    if (SUPPORT_FOLDERS.has(segment)) return { root, folders, inSupport: true }
    current = `${current}/${segment}`
    folders.push(current)
  }
  return { root, folders, inSupport: false }
}

const entryOf = (folder) => `${folder}/${path.posix.basename(folder)}`

function countComponents(dir) {
  try {
    return fs.readdirSync(dir).filter(isComponentFile).length
  } catch {
    return 0
  }
}

/** @type {import("eslint").Rule.RuleModule} */
const rule = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Feature components live in small folders named after their entry component, and only the entry is imported from outside its folder.",
    },
    schema: [
      {
        type: "object",
        properties: {
          srcDir: { type: "string" },
          maxComponents: { type: "integer", minimum: 1 },
        },
        required: ["srcDir"],
        additionalProperties: false,
      },
    ],
    messages: {
      tooMany:
        "{{folder}} holds {{count}} components; at most {{max}} may sit directly in one folder. Group them by screen or section into folders named after their entry component.",
      missingEntry:
        "{{folder}} has no entry component {{entry}}.tsx. Name a component folder after the component that the rest of the app renders.",
      privateImport:
        "{{target}} is private to {{folder}}. Import its entry {{entry}}, or move what other code needs out of the folder.",
    },
  },

  create(context) {
    const [{ srcDir, maxComponents = 10 }] = context.options
    const src = canonical(srcDir)
    const file = canonical(context.filename)
    const dir = path.posix.dirname(file)
    const own = componentFoldersOf(dir)

    function resolve(specifier) {
      if (specifier.startsWith("@/")) return `${src}/${specifier.slice(2)}`
      if (specifier.startsWith("./") || specifier.startsWith("../")) {
        return path.posix.normalize(`${dir}/${specifier}`)
      }
      return null
    }

    function checkImport(node) {
      const source = node.source
      if (source?.type !== "Literal" || typeof source.value !== "string") return
      const target = resolve(source.value)
      if (!target) return
      const targetFolders = componentFoldersOf(path.posix.dirname(target))
      if (!targetFolders) return
      const targetPath = stripExtension(target)
      for (const folder of targetFolders.folders) {
        if (file.startsWith(`${folder}/`)) continue
        if (targetPath === entryOf(folder)) continue
        context.report({
          node: source,
          messageId: "privateImport",
          data: {
            target: source.value,
            folder: path.posix.relative(src, folder),
            entry: `${path.posix.relative(src, folder)}/${path.posix.basename(folder)}`,
          },
        })
        return
      }
    }

    return {
      Program(node) {
        if (!own || own.inSupport) return
        const name = path.posix.basename(file)
        if (isComponentFile(name)) {
          const count = countComponents(dir)
          if (count > maxComponents) {
            context.report({
              node,
              loc: { line: 1, column: 0 },
              messageId: "tooMany",
              data: { folder: path.posix.relative(src, dir), count, max: maxComponents },
            })
          }
        }
        // Every enclosing folder needs its entry, also one that holds only folders.
        for (const folder of own.folders) {
          if (fs.existsSync(`${entryOf(folder)}.tsx`)) continue
          context.report({
            node,
            loc: { line: 1, column: 0 },
            messageId: "missingEntry",
            data: { folder: path.posix.relative(src, folder), entry: path.posix.basename(folder) },
          })
        }
      },
      ImportDeclaration: checkImport,
      ExportNamedDeclaration: checkImport,
      ExportAllDeclaration: checkImport,
      ImportExpression: checkImport,
    }
  },
}

export default rule
