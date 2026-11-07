# Cd3.zip integration — 2026-11-07

Safely extracted 37 files (2,817,173 uncompressed bytes) into an isolated local source-study folder. `cd3-archive-inventory.json` records names, sizes and SHA-256 hashes. Source archive unchanged. The existing repository preserves the earlier handoff and attachments. The live repository has newer images than this ZIP; see `github-assets.md` for that separate audit.

## Contents and use

- `artifacts/CODEX_HANDOFF.md`: read as a parallel prototype handoff. Retained its action-dependent ATB, authoritative simulation and estimated-mechanics constraints. The tested main project remains `../app/`; its 13 × 11 simulation was not replaced by this archive's alternate 12 × 10 prototype.
- `artifacts/app/assets/`: placeholder READMEs/directories, no actual models, spritesheets or tile textures. The main project now has actual authored floor/wall PNGs in its matching asset library, with documented character builder entry points.
- `attachments/IMG_9092.jpg`, `IMG_9716.jpg`, `IMG_9717.jpg`, `IMG_9720.jpg`, `IMG_9721.jpg`: reviewed as gameplay/character references. Used for the Mog silhouette, golden pom, red scarf/wings, and darker slate floor direction. Individual screenshot provenance is user-supplied, not independently verified.
- `attachments/IMG_9718.jpg`: soundtrack-cover artwork, not a directional animation sheet. Not sliced into fake gameplay frames.
- `attachments/22CD7644-2202-4398-8C9C-2F4964B981DB.jpg`: reviewed dungeon comparison image. `E4E20791-6E1E-4BB3-B414-37BD7CB047E9.jpg` is an earlier version of our current prototype.
- `artifacts/rendered/*.jpg`: presentation studies. Their provenance is not verified as original-game output; they are not used as proof of fidelity.
- `artifacts/app/shaders/` and root shader copies: compared with the active implementation. The supplied spatial shader writes ALPHA for every mesh and computes lights per fragment; the active shader preserves an opaque pass and vertex lighting. Its post-process does not actually select separate 6-bit green for RGB565; the active implementation does and is GPU-tested. No blind overwrite of the working shader files.
- `attachments/Pasted Text.txt`: mostly repeats an integration patch already present in the live project. Compared rather than applied twice.

## What remains

No archive model or usable transparent texture set was available to import. The current models/textures are authored approximations. Original equipment, towns/story, complete rosters, companion behavior and numerical formulas remain outstanding. The provided images improve the visual reference baseline but do not verify mechanics or establish original-or-better graphics.
