const SECTIONS = new Set([
  'dependencies',
  'devDependencies',
  'optionalDependencies',
]);

// Direct dependencies of every workspace importer with the version they resolve
// to: [{ importer, name, version }]. Peer suffixes such as "(react@19)" are cut.
export function parseLockfile(text) {
  const deps = [];
  let inImporters = false;
  let importer = '';
  let section = '';
  let name = '';
  for (const line of text.split('\n')) {
    if (/^\S/.test(line)) {
      inImporters = line.startsWith('importers:');
      continue;
    }
    if (!inImporters) continue;
    let m;
    if ((m = line.match(/^ {2}(\S.*):$/))) {
      importer = m[1];
      section = '';
    } else if ((m = line.match(/^ {4}(\w+):$/))) {
      section = SECTIONS.has(m[1]) ? m[1] : '';
    } else if (section && (m = line.match(/^ {6}(?:'([^']+)'|([^\s:]+)):$/))) {
      name = m[1] ?? m[2];
    } else if (section && name && (m = line.match(/^ {8}version: (.+)$/))) {
      deps.push({
        importer,
        name,
        version: m[1].replace(/^'|'$/g, '').split('(')[0],
      });
      name = '';
    }
  }
  return deps;
}

const matches = (pattern, name) =>
  pattern.endsWith('/*')
    ? name.startsWith(pattern.slice(0, -1))
    : name === pattern;

const key = {
  'same-version': (v) => v,
  'same-minor': (v) => v.split('.').slice(0, 2).join('.'),
  'same-major': (v) => v.split('.')[0],
};

// Problems of one family: each member rule needs one distinct key across the
// whole workspace. Returns human-readable lines; empty means aligned.
export function checkFamily(family, deps) {
  const problems = [];
  for (const { rule, packages } of family.members) {
    const found = deps.filter((d) => packages.some((p) => matches(p, d.name)));
    if (found.length === 0) {
      problems.push(
        `${family.name}: no package matches ${packages.join(', ')}`,
      );
      continue;
    }
    const keys = new Set(found.map((d) => key[rule](d.version)));
    if (keys.size > 1) {
      const list = [...new Set(found.map((d) => `${d.name}@${d.version}`))]
        .sort()
        .join(', ');
      problems.push(`${family.name}: ${rule} violated (${list})`);
    }
  }
  return problems;
}

export const checkFamilies = (families, deps) =>
  families.flatMap((family) => checkFamily(family, deps));
