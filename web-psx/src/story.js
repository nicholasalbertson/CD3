// Original Ashlantern campaign state and text. No rendering dependencies.
export const TITLE = 'The Missing Watch';
const CUT = new Set(['archive', 'vigil']);
export function progress(save) {
  const s = save.story;
  // Existing demo saves unlock the same chapter turn-in without replaying the boss.
  const choice = CUT.has(s?.choice) ? s.choice : null;
  return { warden: !!(s?.warden || save.seen?.hollowClear || save.cleared || choice), choice };
}
export function recordWarden(save) {
  save.story = { ...progress(save), warden: true };
}
export function resolve(save, choice) {
  const s = progress(save);
  if (!s.warden || s.choice || !CUT.has(choice)) return false;
  save.story = { ...s, choice };
  return true;
}
export const REVEAL = [
  { who: 'Lumi', text: 'Wait. Look at the teeth on its key. That is the key Bram said was lost in the fire.' },
  { who: 'Lumi', text: 'There is a name scratched into it. His. Take it to Orrin. I want to know what the Warden was actually guarding.' },
];
export const HEARING = [
  { who: 'Old Orrin', text: 'Bram gave the Warden his key. The watch sealed the lower passage so the last families could get out.' },
  { who: 'Lumi', text: 'So when the bell kept ringing, someone was still down there? You told us it was the wind.' },
  { who: 'Old Orrin', text: 'I took their names out of the watch book. I thought leaving the names out would make it easier to wait. I was wrong.' },
  { who: 'Old Orrin', text: 'We can put those names back in the book, or speak them at the well tonight. What should Ashvale do first?' },
];
export const RESPONSE = {
  archive: { who: 'Old Orrin', text: 'Then the names go back in the book. Not as missing supplies. As the people who kept the passage open.' },
  vigil: { who: 'Old Orrin', text: 'I will ring the well bell. This time the whole village will hear why.' },
};
export function journal(save) {
  const s = progress(save);
  if (save.story?.crystal) {
    return { who: 'Journal', text: `Crystal route: ${save.story.crystal}. Ember and Lumi carry the Watch into the Depths.` };
  }
  if (s.choice) return RESPONSE[s.choice];
  if (s.warden) return { who: 'Journal', text: 'The Hollow Warden carried Bram’s old key. Ask Old Orrin in his hut before the story is lost again.' };
  return { who: 'Journal', text: 'Ashvale’s great flame has failed. Follow Lumi into Lantern Hollow. Find out why its watch never came home.' };
}

export const CRYSTAL_BEATS = {
  archive: [
    { who: 'Lumi', text: 'The survey page shows a maintenance cut behind the ice. Safer footing. Harder to turn back.' },
    { who: 'Ember', text: 'Then we take the cut. If the Watch failed here, we fix the path they meant to leave.' },
  ],
  vigil: [
    { who: 'Lumi', text: 'That relay still pulses. Someone wanted a signal out of the Depths.' },
    { who: 'Ember', text: 'We follow the pulse. If a witness is down there, we do not leave them nameless.' },
  ],
  unresolved: [
    { who: 'Lumi', text: 'We go in without a vow. The Depths will ask again.' },
  ],
};
