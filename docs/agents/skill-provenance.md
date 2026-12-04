# Local skill provenance

These nine project skills have supplemental records. The initial evidence was
captured on 2026-12-04. The tables list current installed folder hashes.
Upstream revisions and authenticity are unverified. Package versions and
self-reported skill versions are labeled.

The [root lockfile](../../skills-lock.json) holds the active installation
records. The [archive lockfile](../../.agents/skill-archive/skills-lock.json)
holds the original records for `implement` and `strategic-compact`. See the
[archive](../../.agents/skill-archive/README.md) for restoration instructions.

## Active skills

| Skill | Locally verified evidence | Installed folder SHA-256 |
|---|---|---|
| `brand` | `SKILL.md` declares ClaudeKit `1.0.0`. Locally modified. | `8279b3cf7bc688bbea0f4f6bb001883bf4d25c91eb6939e59149af5fb06355c1` |
| `design-system` | `SKILL.md` declares ClaudeKit `1.0.0`. Locally modified. | `a4494d2488d4c14aa145d1abffed3fed5b4585134d120eb0386d28bd53374a55` |
| `impeccable` | Skill `4.13.2`. Cached npm metadata identifies `pbakaus/impeccable` `4.13.2`. The locally cached Windows x64 engine `0.1.36` matches the skill's checksum manifest. | `f73d98c88105cd9aa4e99477528cd8c04b03b8796aebd9a0dd58c4761bb99f2f` |
| `playwright-cli` | The installed Microsoft `@playwright/cli` is `0.1.25`. The project skill file has no recorded revision. | `54c3f1e47b2566ecc3a2c1515823f77f4609edfe8029351924311dafc0d2ba66` |
| `ui-ux-pro-max` | Local skill, Python search code, and `data/data-provenance.json` present. No local skill release or upstream revision receipt was found. | `a05da3ecc3f0388191425ae07bf4c796e5d500666b006954cb65f44f17f04622` |

### Local changes on 2026-12-05

- `brand` had installed folder SHA-256
  `b0b3a18a491d327e5655f069f0fdf85c3b60f8929e9ae98d5c03c69ed8bd8ade`.
  `SKILL.md`, `references/update.md`, and `references/approval-checklist.md`
  use the project skill paths and describe the sync inputs and output.
  `scripts/sync-brand-to-tokens.cjs` resolves the sibling generator from its
  script directory and returns a failure when synchronization cannot complete.
- `design-system` had installed folder SHA-256
  `c30f4f976ec8caed7dd0074c7012b5f5e36cfd2c0a576fb04e7c10802305b86a`.
  `SKILL.md` links to its standalone Tailwind reference and removes the
  archived skill dependency. `scripts/embed-tokens.cjs` stops searching when
  the parent directory equals the current directory.

## Archived skills

| Skill | Locally verified evidence | Installed folder SHA-256 |
|---|---|---|
| `banner-design` | `SKILL.md` declares ClaudeKit `1.0.0` | `78c53d99e35bbb0140fa55e9909e78c28b9e02e46ea8ca7a2574b2906d2d9391` |
| `design` | `SKILL.md` declares ClaudeKit `2.1.0` | `f357dddfa742bd25ccea19556a4d7a31c3bf620bdbfe1998ebdd5cbfb9e49b7c` |
| `slides` | `SKILL.md` declares ClaudeKit `1.0.0` | `8ac362d2a8be33de40b24c9be971d486898ddd4156a73ee7a59e8b33e149512e` |
| `ui-styling` | `SKILL.md` declares ClaudeKit `1.0.0` | `a7cfd22464e509ef8ea49a439ad1b9ec4a23673d5427e1d100055051df6dadc1` |

## Folder fingerprints

The digests use the local Vercel `skills` 1.10.1 lockfile algorithm. Sort
relative paths bytewise using `/` separators. Exclude `metadata.json`, `.git`,
`__pycache__`, and `__pypackages__`. Normalize CRLF to LF for files without NUL
bytes. For each file, hash its UTF-8 path, a NUL, the decimal byte count after
normalization, a NUL, and its normalized bytes.
