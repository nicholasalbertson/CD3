# CD3 mechanics — 0.3 depth pass

The authoritative runtime is `simulation.gd`. Its action-driven ATB model is inspired by the supplied manual summary; numerical values and all new behaviour are authored ESTIMATEs, not measurements of the original game.

## Data

`data/balance.json` contains the dungeon roster, enemy statistics, action costs, item definitions/prices, weighted consumable loot, stock unlocks, training/tempering costs, progression and town dialogue. `game_data.gd` validates its schema and references on startup. Geometry, several combat formulas, trap values and presentation timings remain in code.

## Actions and combat

Eight-way movement and attacks cannot cut wall corners. Enemy ATB advances only on accepted dungeon actions; town services, menus and companion order selection are safe. Telegraphs remain visible for another player action. Goblin warns before its club attack; Tonberry warns for two enemy actions before a knife strike. Bomb explodes when weakened, Skeleton uses lines, Malboro breath poisons. Cinder Wisp burns and Crystal Mite blinds. Boss phases and the original three-dungeon ending remain.

Poison and burn deal damage over actions. Blindness can make physical attacks miss. Ward reduces enemy damage; Haste grants foes less ATB; Regen heals over actions. Slumber pauses regular foes, damage wakes them, and bosses resist it. Gale pushes foes and cancels their current telegraph. The HUD shows remaining durations. All status rules are original balance decisions.

## Gil and equipment

Twelve consumables and ten equipment definitions are available. Room loot and enemy drops include the new supplies. Stock unlocks after guardian clears; Ember gear is sold after two clears and Astral after three. Training permanently improves vitality (five ranks) and Mog attack (three). Paid tempering adds +1 to equipped gear and repairs it, capped at +9. Repairs, supplies, purchases and training debit real in-game wallet state; no real-money transactions exist.

## Town, Mog and onboarding

Pip, Brinn and Luma are solid town interactables with two-line conversations at each of four story stages. Move beside one and use/touch it to talk. Mog offers Assist, Guard and Hold orders in Pause. Guard follows and mitigates enemy damage when adjacent; Hold defends its current tile; swapping places still lets the player pass.

The optional first-floor guide reacts to dungeon movement, a landed attack and item use. Town walking does not complete it. Pause toggles the guide. Additional partners and a full quest system remain outside this pass.

## Saves

The `cd3-save` v2 checksum/backup and v1 migration remain. Optional fields persist training, commands, tutorial and NPC conversation flags, and effects. Old saves default these fields safely. Town resumes validate and restore party positions, including Mog's Hold position. New NPC cells can make an old saved cell invalid; that actor is moved to a safe town position instead.
