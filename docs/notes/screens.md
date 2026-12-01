# Screens and controls

Moved word for word from NOTES.md on 30 Nov 2026 (desktop/PLAN-notes.md). Still to be reworked into this file's four parts (how it works now; decisions, and why; agreed, not built; tests), from these lines and from the entries tagged `screens` in docs/history/.

## Chat branch toolbar and transport controls (2.2.003–2.2.008, 9–10 Nov 2026; ChatGPT with kr37, merged into dev as 2.2.009)

- Playing's context toolbar has a centered chevron to collapse/show only the option row. Transport, waveform, volume and playlist remain visible; the setting survives redraws and is kept per browser in localStorage (`37player.playingToolbarCollapsed`). Colours follow existing CSS variables, including high contrast.
- Previous/next controls in Playing, Library and the splitter share our own inline SVG (`ICON_SKIP_BACK` / `ICON_SKIP_FORWARD`), the same on every device instead of the platform's ⏮ ⏭ glyphs (kr37's to-do: "something of our own"). 2.2.009 (Claude, reviewing the branch): a bar and one triangle, the usual sign for previous/next track, where the branch had two triangles (the sign for rewind/fast-forward). The toolbar chevron's label is translated (`playingToolbarShow` / `playingToolbarHide`).

## From "Non-obvious decisions"

- **The PIN only guards against accidental edits.** The repo is public.
