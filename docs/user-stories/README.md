# User stories

[GitHub issues](https://github.com/applifting-vsecourse/team-4/issues) are the single source of truth for story requirements, acceptance criteria and approval. Read and update the corresponding issue, subject to PM authorization in [CLAUDE.md](../../CLAUDE.md).

Markdown stories (`f*.md`), the coverage report and `docs/sprints/*/stories/` are private local PM working material. They are ignored by Git and are not available in fresh clones. Existing local copies are preserved when untracked in this change. Do not commit them or treat them as authoritative.

The import script, manifest and labels remain as PM tooling. Import requires explicit PM authorization and local story files; never use a local copy to overwrite newer issue requirements. The importer is not part of the normal implementation workflow.

The manifest's `source` and `source_sha256` record the historical workbook's filename and hash, not a file required in the current checkout or an authority for current requirements. The importer reads `repository` and `stories`; it does not read these source fields or open the XLSX. The [historical workbook](https://github.com/applifting-vsecourse/team-4/blob/31a5148de22c831e8509a4a6baee1fc35fafc2f0/Akc.io_feature_breakdown_final.xlsx) remains available in Git history, immediately before its [removal](https://github.com/applifting-vsecourse/team-4/commit/9aa3a58e465f2c3c239bcde6929fc349d23add61). Its SHA-256 matches `source_sha256` in the manifest.

See the [Sprint 2 issue index](../sprints/sprint-2/story-index.md). Historical Git revisions may still contain Markdown copies.
