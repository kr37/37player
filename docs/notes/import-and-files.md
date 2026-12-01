# Import, files and conversion

Moved word for word from NOTES.md on 30 Nov 2026 (desktop/PLAN-notes.md). Still to be reworked into this file's four parts (how it works now; decisions, and why; agreed, not built; tests), from these lines and from the entries tagged `import-and-files` in docs/history/.

## From "Non-obvious decisions"

- **Re-encode target is AAC 192 kbps, 44.1 kHz, stereo, `.m4a`.** It re-encodes only uncompressed audio, codecs a browser can't play, and odd channel counts or sample rates. An ordinary 192k MP3 is never touched.
- **Tag edits must never need a re-encode, and must never silently destroy tag information.** Getting the right audio in the right order matters more than perfect metadata.
