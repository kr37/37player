# Backups, restore and the first run

Moved word for word from NOTES.md on 30 Nov 2026 (desktop/PLAN-notes.md). Still to be reworked into this file's four parts (how it works now; decisions, and why; agreed, not built; tests), from these lines and from the entries tagged `backups` in docs/history/.

## From "Non-obvious decisions"

- **Who keeps backups** (`doc.keepers`, `root.backupKeepers`: device name → time): a device with an automatic backup folder notes its backups in the shared library, at most every 12 hours, since each note is a new version. Merged per device, the later time winning (`syncMergeKeepers`, in the engine). Shown on the button's tooltip, in Settings → Backups and Shared library: "Backed up by kr37's laptop, today". No roles: any device can be a keeper.
- **Backup folders use ID filenames** under "Library - do not touch". Readable names would invite reorganizing. A Portable export is the player-ready copy.
- **An empty library never backs up,** so a wiped browser can't overwrite a good backup. A backup folder belongs to one copy of the app; another copy only takes it over by an explicit choice.
