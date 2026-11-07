# Documented baseline and remaining questions

Source: Square's original Chocobo's Dungeon 2 manual, printed page 12, mirrored at:
https://dlf.emu-land.net/manuals/psx/Chocobo%27s%20Magical%20Dungeon%202%20%28U%29.pdf

Enemy attack-bar progress stops while Chocobo is idle. Player actions advance it. At a full bar, the enemy acts and its bar resets. Movement, attacks, and item use count as actions. Relative speed affects how many actions are available.

This is a qualitative rule. Exact increment sizes, ordering, tie handling, and speed formulas have not been measured from the game. Select and label prototype defaults rather than presenting them as recovered formulas.

For this first milestone, propose a seedable dungeon with a player, one enemy type, one follower, one usable healing item, stairs, and a compact HUD. Use original simple visuals with an elevated view. These are prototype design choices.

Make the simulation independent of animation. Check idle behavior and scheduler progress with actual state assertions, and add collision, item, follower, and floor-transition assertions. Tests should exercise the same state transition functions used during play.

Do not claim visual fidelity: no original screenshots are supplied. Supply a screenshot of the prototype and describe its limitations.
