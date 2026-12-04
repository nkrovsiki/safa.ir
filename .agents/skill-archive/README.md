# Archived project skills

Codex discovers repository skills in `.agents/skills/`. This sibling directory
holds the six inactive skill folders intact. Keep the archive outside skill
roots and avoid linking it from a discovery root.

The archived [skills-lock.json](skills-lock.json) keeps the original source,
revision, upstream path and folder hash for `implement` and
`strategic-compact`. The four other archived skills retain their local evidence
and hashes in the [provenance record](../../docs/agents/skill-provenance.md).

## Restore a skill

1. With project approval, verify the folder against its recorded SHA-256 and
   check that `.agents/skills/<name>` is free.
2. From the repository root, move only that complete folder back. Replace
   `<name>` with the skill's directory name.

   ```powershell
   Move-Item -LiteralPath '.agents/skill-archive/<name>' -Destination '.agents/skills'
   ```

3. If the skill has an archived lock entry, move that entry verbatim into the
   root `skills-lock.json` under `skills`. Otherwise, move its row to the active
   section of the provenance record. Preserve the existing hash and evidence.
4. Start a fresh Codex session and verify discovery and the original invocation
   policy. For `implement`, verify explicit-only invocation.

The active `design-system` skill refers to `ui-styling` in its integration
guidance. Use the active skill's standalone guidance unless `ui-styling` has
been restored.
