// Components build on api/, lib/ and hooks/, never the other way round. This
// holds at every level: a feature's own layers, the lib/ and hooks/ private to
// a component folder, and the shared src/lib, src/hooks and src/config. What
// both sides need, a type included, lives in the nearest lib/.
//
// Paths are globs relative to `basePath` (the app root); a .tsx file under
// lib/ or hooks/ is support code, not a component.
export const supportCodeZone = {
  target: [
    "./src/{lib,hooks,config}/**",
    "./src/features/*/{api,lib,hooks}/**",
    "./src/features/*/components/**/{lib,hooks}/**",
  ],
  from: ["./src/components/**/*.tsx", "./src/features/*/components/**/*.tsx"],
  except: ["**/{lib,hooks}/**"],
  message:
    "api/, lib/ and hooks/ must not import from a component; move what both need to the nearest lib/.",
}
