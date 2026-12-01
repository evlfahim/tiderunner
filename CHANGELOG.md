# Changelog

## 0.1.0

Initial release.

- Daily seed from the UTC date (FNV-1a) — deterministic track, tide, currents, and obstacles
- Rising tide floor that narrows the safe path and increases pressure
- Directional current zones (left/right push, slow/boost)
- Water-pressure meter that punishes lingering near the waterline
- Jump / slide / move controls with keyboard and touch
- Score, best-run, and per-day best stored locally
- Shareable run code (`TR1:<seed>:<score>:<outcome>:<date>`)
- Pause, restart, mute, and reduced-motion support
- Pure core logic (no DOM/Canvas) exposed as a plugin factory
