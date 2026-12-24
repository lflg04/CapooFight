const { test } = require('node:test');
const assert = require('node:assert/strict');
const { create, step, choose, valid, gunnerMuzzle } = require('./engine.js');

const frame = 1 / 60;
const copy = state => JSON.parse(JSON.stringify(state));

function game(role = 'fighter') {
  const state = create(role);
  state.seed = 123;
  return state;
}

test('upgrades affect a new hero but never leak between games', () => {
  const { hero } = create('gunner', { hp: 1, atk: 3, def: 5, speed: 2 });
  assert.deepEqual([hero.hp, hero.maxHp, hero.atk, hero.def, hero.speed], [110, 110, 16, 5, 240]);
  assert.equal(create('gunner').hero.atk, 10);
  assert.equal(create('fighter').hero.atk, 25);
  assert.throws(() => create('unknown'), RangeError);
});

test('diagonal movement is normalized, and rocks and HUD block movement', () => {
  const s = game();
  const start = { ...s.hero };
  step(s, { x: -1, y: -1 }, 0.1);
  const d = Math.hypot(s.hero.x - start.x, s.hero.y - start.y);
  assert.ok(Math.abs(d - start.speed * 0.1) < 1e-8);
  assert.equal(s.hero.face, -1);
  const rock = s.rocks[0];
  Object.assign(s.hero, { x: rock.x - 75, y: rock.y });
  step(s, { x: 1 }, 0.2);
  assert.equal(s.hero.x, rock.x - rock.r - s.hero.r);
  step(s, { y: -1 }, 0.7);
  assert.equal(s.hero.y, 90 + s.hero.r);
});

test('fourth kill and level-up queue two choices and freeze the entire world', () => {
  const s = game();
  s.kills = 3;
  s.hero.xp = 92;
  Object.assign(s.enemies[0], { x: s.hero.x - 80, y: s.hero.y });
  const events = step(s, { interact: true }, frame);
  assert.deepEqual(events.map(e => e.type), ['attack', 'hit', 'kill', 'level', 'chest']);
  assert.deepEqual(s.pending, ['level', 'chest']);
  assert.equal(s.hero.level, 2);
  assert.equal(s.hero.xp, 0);
  assert.equal(valid(copy(s)), true);
  assert.equal(choose(s, 'hp'), false);
  assert.equal(choose(s, 'def'), true);
  const frozen = copy(s);
  assert.deepEqual(step(s, { x: 1, attack: true }, 1), []);
  assert.deepEqual(s, frozen);
  assert.equal(choose(s, 'speed'), true);
  assert.equal(choose(s, 'atk'), false);
  assert.deepEqual([s.hero.def, s.hero.speed, s.hero.atk], [3, 245, 25]);
});

test('chests open automatically only when close and expire on the game clock', () => {
  const s = game();
  s.chests = [45, 85, 120].map(dx => ({ x: s.hero.x + dx, y: s.hero.y, life: 0.04 }));
  step(s, {}, frame);
  assert.deepEqual(s.pending, ['chest']);
  assert.equal(s.chests.length, 2);
  choose(s, 'atk');
  assert.equal(s.hero.atk, 30);
  step(s, { interact: true }, frame);
  assert.deepEqual(s.pending, ['chest']);
  choose(s, 'atk');
  step(s, {}, frame);
  assert.deepEqual(s.chests, []);
  assert.deepEqual(s.pending, []);
});

test('gunner auto-aims, can fire faster and collects gold for gift kills', () => {
  const s = game('gunner');
  const gift = s.enemies.find(e => e.type === 'gift');
  Object.assign(gift, { x: s.hero.x + 105, y: s.hero.y });
  const fast = copy(s);
  const events = step(s, {}, 0.21);
  assert.equal(events.filter(e => e.type === 'attack').length, 1);
  assert.equal(events.find(e => e.type === 'gold').amount, 8);
  assert.equal(s.gold, 8);
  assert.equal(s.hero.xp, 12);
  const burst = step(fast, { attack: true }, 0.21);
  assert.equal(burst.filter(e => e.type === 'attack').length, 2);
  assert.equal(fast.shots.length, 1);
});

test('gunner shots leave the rim and point at the target in all eight directions', () => {
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
    if (!dx && !dy) continue;
    const s = game('gunner');
    const h = s.hero;
    h.face = -1;
    const target = Object.assign(s.enemies[0], { x: h.x + dx * 90, y: h.y + dy * 90 });
    const attack = step(s, {}, frame).find(e => e.type === 'attack');
    const shot = s.shots[0];
    const muzzle = gunnerMuzzle(h);
    assert.equal(h.face, dx || -1);
    if (dy) assert.equal(Math.sign(h.aimY), dy);
    assert.ok(Math.abs(Math.hypot(shot.vx, shot.vy) - 645) < 1e-8);
    const distance = Math.hypot(target.x - muzzle.x, target.y - muzzle.y);
    for (const axis of ['x', 'y']) {
      const direction = (target[axis] - muzzle[axis]) / distance;
      assert.ok(Math.abs(attack[axis] - muzzle[axis] - 9 * direction) < 1e-8);
      assert.ok(Math.abs(shot[axis] - attack[axis] - 645 * frame * direction) < 1e-8);
    }
  }
});

test('backpedalling keeps aim between shots and previous saves still load', () => {
  const s = game('gunner');
  assert.ok(valid(copy(s)));
  Object.assign(s.enemies[0], { x: s.hero.x + 110, y: s.hero.y - 60 });
  step(s, { x: -1 }, frame);
  const loaded = copy(s);
  assert.ok(valid(loaded));
  for (let i = 0; i < 12; i++) {
    step(s, { x: -1 }, frame);
    assert.equal(s.hero.face, 1);
    assert.equal(s.hero.aimY, loaded.hero.aimY);
  }
  assert.ok(s.hero.x < loaded.hero.x);
  loaded.hero.aimY = 2;
  assert.equal(valid(loaded), false);
});

test('gunner shots hit at point blank and stop at a rock beside the muzzle', () => {
  const close = game('gunner');
  Object.assign(close.enemies[0], { x: close.hero.x - 5, y: close.hero.y });
  assert.ok(step(close, {}, frame).some(e => e.type === 'hit'));
  assert.equal(close.shots.length, 0);

  const s = game('gunner');
  const rock = s.rocks[0];
  Object.assign(s.hero, { x: rock.x - rock.r - s.hero.r, y: rock.y });
  const target = Object.assign(s.enemies[0], { x: rock.x + rock.r + 42, y: rock.y });
  const events = step(s, {}, 0.1);
  assert.ok(events.some(e => e.type === 'attack'));
  assert.equal(target.hp, target.maxHp);
  assert.equal(s.shots.length, 0);
});

test('the boss arrives at five seconds, fires a spread and drops a chest', () => {
  const s = game();
  s.elapsed = 4.95;
  const events = step(s, {}, 0.05);
  assert.equal(events.filter(e => e.type === 'boss').length, 1);
  const boss = s.enemies.find(e => e.type === 'boss');
  for (const rock of s.rocks) {
    // 岩石与场地边界之间要能容纳一个 Boss。
    const gap = Math.min(rock.x, 1200 - rock.x, rock.y - 90, 675 - rock.y) - rock.r;
    assert.ok(gap >= 2 * boss.r);
  }
  Object.assign(boss, { x: s.hero.x - 190, y: s.hero.y, cooldown: 0 });
  step(s, {}, frame);
  assert.equal(s.shots.length, 3);
  assert.ok(valid(copy(s)));
  for (const [i, p] of s.shots.entries()) {
    assert.ok(p.enemy);
    assert.ok(Math.abs(Math.atan2(p.vy, p.vx) - [-0.21, 0, 0.21][i]) < 1e-8);
  }
  const before = s.hero.xp;
  s.hero.cooldown = 0;
  Object.assign(boss, { x: s.hero.x - 105, y: s.hero.y, hp: s.hero.atk });
  step(s, {}, frame);
  assert.equal(s.hero.xp - before, 40);
  assert.equal(s.chests.length, 1);
  assert.equal(s.enemies.some(e => e.type === 'boss'), false);
  assert.equal(step(s, {}, 0.25).some(e => e.type === 'boss'), false);
});

test('projectiles cannot pile up off the map, cross rocks or inflict stacked damage', () => {
  const s = game();
  const shot = { x: s.hero.x, y: s.hero.y, vx: 205, vy: 0, damage: 20, enemy: true, life: 7 };
  s.shots = [shot, { ...shot }, { ...shot, x: 1199 }, { ...shot, ...s.rocks[0] }];
  const events = step(s, {}, frame);
  assert.equal(s.shots.length, 0);
  assert.equal(s.hero.hp, 80);
  assert.equal(events.filter(e => e.type === 'hurt').length, 1);
});

test('a JSON round trip preserves motion, timers and subsequent spawns', () => {
  const s = game('gunner');
  step(s, {}, 0.1);
  const loaded = copy(s);
  assert.ok(valid(loaded));
  const input = { x: 1, attack: true };
  assert.deepEqual(step(s, input, 2), step(loaded, input, 2));
  assert.deepEqual(s, loaded);
});

test('empty, malformed and completed saves are rejected', () => {
  for (const value of [undefined, null, {}, [], 'null', { hero: {} }]) assert.equal(valid(value), false);
  for (const corrupt of [
    s => { s.result = 'lost'; },
    s => { s.elapsed = 55; },
    s => { s.role = 'unknown'; },
    s => { s.hero.def = -1; },
    s => { s.hero.hp = 0; },
    s => { s.hero.speed = Infinity; },
    s => { s.hero.x = NaN; },
    s => { s.hero.y = 95; },
    s => { s.enemies[0].type = 'constructor'; },
    s => { s.shots.push({}); },
    s => { s.rocks[0].x = -1; },
    s => { s.pending.push('bogus'); },
    s => { s.gold = 9999; },
    s => { delete s.seed; },
  ]) {
    const s = game();
    corrupt(s);
    assert.equal(valid(s), false);
  }
});

for (const role of ['fighter', 'gunner']) {
  test(role + ' can survive a full run and only collect the win reward once', () => {
    const s = game(role);
    let gifts = 0, bosses = 0;
    const turns = [[1, 0], [0, -1], [-1, 0], [0, 1]];
    for (let i = 0; i < 3400 && !s.result; i++) {
      const [x, y] = turns[Math.floor(i / 120) % turns.length];
      const events = step(s, { x, y, attack: true, interact: true }, frame);
      gifts += events.filter(e => e.type === 'gold').length;
      bosses += events.filter(e => e.type === 'boss').length;
      if (!s.result) assert.ok(valid(s));
      while (s.pending.length) assert.ok(choose(s, 'atk'));
    }
    assert.equal(bosses, 1);
    assert.equal(s.result, 'won');
    assert.equal(s.elapsed, 55);
    assert.equal(s.gold, 180 + gifts * 8);
    const finished = copy(s);
    step(s, {}, 2);
    assert.deepEqual(s, finished);
  });
}

test('standing still risks death and earns only survived seconds plus gifts', () => {
  const s = game();
  s.seed = 1;
  let gifts = 0;
  for (let i = 0; i < 60 && !s.result; i++) {
    gifts += step(s, {}, 1).filter(e => e.type === 'gold').length;
    while (s.pending.length) choose(s, 'atk');
  }
  assert.equal(s.result, 'lost');
  assert.ok(s.elapsed < 55);
  assert.equal(s.gold, Math.floor(s.elapsed) + gifts * 8);
  const finished = copy(s);
  step(s, {}, 55);
  assert.deepEqual(s, finished);
});
