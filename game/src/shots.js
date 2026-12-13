// Screenshot presets (?shot=cover|fireball|mend|gate): real mid-battle states
// of the actual game — wounded units, spent turns, armed abilities — arranged
// so each capture shows the grid, ranges, turn order, and objective at once.
import { burst, floatText } from './effects.js';
import { pushLog } from './state.js';

export function shotChapter(shot) {
  if (shot === 'mend') return 1;
  if (shot === 'gate') return 2;
  return 0;
}

function place(game, name, x, y, hp) {
  const unit = game.units.find((u) => u.name === name);
  unit.x = x;
  unit.y = y;
  unit.px = x;
  unit.py = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function activate(game, name) {
  const index = game.queue.findIndex((u) => u.name === name);
  game.queue.forEach((unit, i) => { unit.acted = i < index; });
  return index;
}

export function applyShotPreset(game, shot) {
  if (shot === 'fireball') {
    place(game, 'Mira', 5, 4, 22);
    place(game, 'Rowan', 2, 2, 17);
    place(game, 'Sera', 4, 4, 18);
    place(game, 'Ansel', 2, 5, 22);
    place(game, 'Kit', 4, 3, 15);
    place(game, 'Ghor', 7, 4, 24);
    place(game, 'Pell', 6, 4, 13);
    place(game, 'Bram', 7, 5, 27);
    place(game, 'Vex', 9, 3, 19);
    place(game, 'Mother Sable', 9, 6, 18);
    place(game, 'Rusk', 8, 7, 20);
    pushLog(game, '<b>Kit</b> slips off the bridge — the raiders bunch up behind Ghor.');
    pushLog(game, '<b>Sera</b> to move — her Fireball is ready.');
    return { round: 2, queue: game.queue, turnIndex: activate(game, 'Sera'), hover: { x: 7, y: 4 }, ability: true };
  }

  if (shot === 'mend') {
    place(game, 'Mira', 4, 4, 11);
    place(game, 'Rowan', 2, 3, 16);
    place(game, 'Sera', 2, 6, 14);
    place(game, 'Ansel', 3, 5, 20);
    place(game, 'Kit', 5, 6, 18);
    place(game, 'Karn', 9, 4, 38);
    place(game, 'Ghor', 6, 4, 21);
    place(game, 'Pell', 6, 2, 12);
    place(game, 'Vex', 9, 2, 19);
    place(game, 'Mother Sable', 9, 6, 15);
    place(game, 'Rusk', 7, 6, 17);
    place(game, 'Bram', 8, 5, 26);
    const mira = game.units.find((u) => u.name === 'Mira');
    mira.statuses.burn = 2;
    pushLog(game, '<b>Ghor</b> crits <b>Mira</b> for 11 on the ice — no footing, no mercy.');
    pushLog(game, '<b>Ansel</b> to move — Mend can reach Mira and cleanse the burn.');
    return { round: 3, queue: game.queue, turnIndex: activate(game, 'Ansel'), hover: { x: 4, y: 4 }, ability: true };
  }

  if (shot === 'gate') {
    place(game, 'Mira', 6, 4, 19);
    place(game, 'Rowan', 3, 2, 15);
    place(game, 'Sera', 3, 6, 12);
    place(game, 'Ansel', 2, 5, 18);
    place(game, 'Kit', 8, 5, 16);
    place(game, 'The Herald', 8, 4, 14);
    place(game, 'Karn’s Shade', 9, 6, 31);
    place(game, 'Ghor', 7, 3, 18);
    place(game, 'Vex', 10, 2, 12);
    place(game, 'Mother Sable', 10, 7, 18);
    place(game, 'Pell', 6, 6, 9);
    place(game, 'Rusk', 6, 3, 13);
    const herald = game.units.find((u) => u.name === 'The Herald');
    herald.statuses.burn = 2;
    floatText(game, 8, 4, '-7 🔥', '#ff9a3d', true);
    burst(game, 9, 4, '#ffb84d', 18, 90);
    pushLog(game, '<b>Sera</b>’s fireball catches <b>The Herald</b> — the Gate is within reach.');
    pushLog(game, '<b>Kit</b> to move — end the turn on the Ember Gate to win.');
    return { round: 4, queue: game.queue, turnIndex: activate(game, 'Kit'), hover: { x: 9, y: 4 }, ability: false };
  }

  // cover: Mira holds the bridge face-to-face with Ghor, Kit on his flank.
  place(game, 'Mira', 5, 4, 24);
  place(game, 'Rowan', 4, 2, 20);
  place(game, 'Sera', 3, 5, 18);
  place(game, 'Ansel', 2, 4, 22);
  place(game, 'Kit', 7, 4, 17);
  place(game, 'Ghor', 6, 4, 19);
  place(game, 'Pell', 7, 2, 12);
  place(game, 'Vex', 9, 3, 19);
  place(game, 'Mother Sable', 8, 6, 18);
  place(game, 'Rusk', 8, 7, 20);
  place(game, 'Bram', 10, 5, 32);
  const ghor = game.units.find((u) => u.name === 'Ghor');
  ghor.statuses.burn = 2;
  burst(game, 6, 4, '#ff8a3d', 14, 120);
  pushLog(game, '<b>Kit</b> flanks <b>Ghor</b> on the bridge — +15 hit, +2 damage for the next strike.');
  pushLog(game, '<b>Mira</b> to move — Ghor is in sword range, and Kit has his flank.');
  return { round: 2, queue: game.queue, turnIndex: activate(game, 'Mira'), hover: { x: 6, y: 4 }, ability: false };
}
