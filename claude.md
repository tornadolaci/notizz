# Notizz

See [README.md](README.md) for user workflows and [server/README.md](server/README.md) for setup, tests, synchronization and release instructions.

- Keep UI text in Hungarian. Keep code and comments in English.
- Preserve the deployment base path `/app/notizz/` and hash routes.
- The active UI lives in `src/lib/paper/`. Keep its CSS scoped and test light and dark modes.
- Preserve card and row IDs, account isolation, pending offline edits and existing database fields. Exercise concurrent updates and offline reopening against a local test database.
- The repository is public. Keep credentials, mail logs and browser state out of version control.
