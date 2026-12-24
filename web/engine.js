// 坐标以世界像素为单位，时间以秒为单位。
const CapooEngine = (() => {
  'use strict';

  const WIDTH = 1200, TOP = 90, HEIGHT = 675, DURATION = 55;
  const types = {
    basic: { r: 20, hp: 25, speed: 84, damage: 10, xp: 8 },
    elite: { r: 24, hp: 45, speed: 74, damage: 14, xp: 12 },
    gift:  { r: 18, hp: 1, speed: 130, damage: 0, xp: 12 },
    boss:  { r: 40, hp: 200, speed: 68, damage: 20, xp: 40 },
  };
  const rocks = [
    { x: 228, y: 237, r: 37 }, { x: 409, y: 523, r: 35 },
    { x: 562, y: 210, r: 32 }, { x: 829, y: 442, r: 40 },
    { x: 1025, y: 263, r: 33 },
  ];
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const tick = (timer, dt) => Math.max(0, timer - dt);

  // 存档保留随机数状态，读档后可延续原来的随机序列。
  function random(s) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }

  function enemy(type, x, y, patrol = 0) {
    const { hp, r } = types[type];
    // patrol 为 ±1 时横向巡逻，±2 时纵向巡逻，符号表示方向，0 表示追击。
    return { type, x, y, r, hp, maxHp: hp, patrol, hurt: 0, cooldown: 0.9 };
  }

  function create(role, upgrades = {}) {
    if (role !== 'fighter' && role !== 'gunner') throw new RangeError('Unknown role');
    const rank = key => clamp(Math.trunc(upgrades[key]) || 0, 0, 5);
    const maxHp = 100 + 10 * rank('hp');
    return {
      role, elapsed: 0, kills: 0, gold: 0, result: null, pending: [],
      seed: Math.floor(Math.random() * 4294967296),
      hero: {
        x: 600, y: 382, r: 28, face: 1, moving: false, hurt: 0, invulnerable: 0,
        hp: maxHp, maxHp, atk: (role === 'fighter' ? 25 : 10) + 2 * rank('atk'),
        def: rank('def'), speed: 220 + 10 * rank('speed'), level: 1, xp: 0, cooldown: 0,
      },
      enemies: [
        enemy('basic', 382, 298), enemy('basic', 757, 316), enemy('elite', 138, 437, 1),
        enemy('basic', 95, 154, 2), enemy('gift', 923, 182, -1), enemy('basic', 659, 624),
        enemy('elite', 1099, 551), enemy('basic', 323, 618, -2),
        enemy('basic', 1034, 401, -1), enemy('elite', 379, 149, 1),
      ],
      rocks: rocks.map(rock => ({ ...rock })), shots: [], chests: [],
    };
  }

  function spawn(s, boss = false) {
    const roll = random(s);
    const type = boss ? 'boss' : roll < 0.12 ? 'gift' : roll < 0.37 ? 'elite' : 'basic';
    const { r } = types[type];
    const horizontal = random(s) < 0.5;
    const dir = random(s) < 0.5 ? -1 : 1;
    const patrol = !boss && (type === 'gift' || random(s) < 0.3);
    const e = enemy(type, 0, 0, patrol ? dir * (horizontal ? 1 : 2) : 0);
    for (let i = 0; i < 12; i++) {
      e.x = horizontal ? (dir > 0 ? r : WIDTH - r) : r + random(s) * (WIDTH - 2 * r);
      e.y = horizontal ? TOP + r + random(s) * (HEIGHT - TOP - 2 * r) : (dir > 0 ? TOP + r : HEIGHT - r);
      if (distance(e, s.hero) > 300 && s.enemies.every(other => distance(e, other) > r + other.r)) break;
    }
    if (distance(e, s.hero) < 300) {
      if (horizontal) e.x = WIDTH - e.x;
      else e.y = TOP + HEIGHT - e.y;
      e.patrol *= -1;
    }
    s.enemies.push(e);
    return e;
  }

  // 沿半径把角色推回岩石边缘，保留切向移动。
  function move(s, actor, dx, dy) {
    const { x, y, r } = actor;
    actor.x = clamp(x + dx, r, WIDTH - r);
    actor.y = clamp(y + dy, TOP + r, HEIGHT - r);
    let blocked = actor.x !== x + dx || actor.y !== y + dy;
    for (const rock of s.rocks) {
      const d = distance(actor, rock);
      if (d >= rock.r + r) continue;
      const scale = (rock.r + r) / (d || 1);
      actor.x = rock.x + (actor.x - rock.x) * scale;
      actor.y = rock.y + (actor.y - rock.y) * scale;
      blocked = true;
    }
    return blocked;
  }

  function gunnerMuzzle(hero) {
    return { x: hero.x + 2 * hero.face, y: hero.y - 1 };
  }

  function shoot(s, source, angle, hostile) {
    const speed = hostile ? 205 : 645;
    s.shots.push({
      x: source.x, y: source.y, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle),
      enemy: hostile, damage: hostile ? types.boss.damage : s.hero.atk,
    });
  }

  function chase(s, dt) {
    const h = s.hero;
    for (const e of s.enemies) {
      e.hurt = tick(e.hurt, dt);
      const d = distance(e, h);
      const speed = types[e.type].speed * (1 + s.elapsed / 90) * dt;
      if (e.type !== 'gift' && d < 200) e.patrol = 0;
      if (e.patrol) {
        const step = Math.sign(e.patrol) * speed;
        if (move(s, e, Math.abs(e.patrol) === 1 ? step : 0, Math.abs(e.patrol) === 2 ? step : 0)) {
          e.patrol *= -1;
        }
      } else if (d > (e.type === 'boss' ? 172 : h.r + e.r - 5)) {
        move(s, e, (h.x - e.x) * speed / d, (h.y - e.y) * speed / d);
      }
      if (e.type === 'boss') {
        e.cooldown = tick(e.cooldown, dt);
        if (!e.cooldown && d < 650) {
          const angle = Math.atan2(h.y - e.y, h.x - e.x);
          for (const offset of [-0.21, 0, 0.21]) shoot(s, e, angle + offset, true);
          e.cooldown = 1.08;
        }
      }
    }
    for (let i = 0; i < s.enemies.length; i++) {
      const a = s.enemies[i];
      for (let j = i + 1; j < s.enemies.length; j++) {
        const b = s.enemies[j], d = distance(a, b);
        if (d >= a.r + b.r) continue;
        const overlap = (a.r + b.r - d) / 2;
        const dx = d ? (a.x - b.x) * overlap / d : overlap;
        const dy = d ? (a.y - b.y) * overlap / d : 0;
        move(s, a, dx, dy);
        move(s, b, -dx, -dy);
      }
    }
  }

  function hit(events, e, amount) {
    e.hp -= amount;
    e.hurt = 0.13;
    events.push({ type: 'hit', x: e.x, y: e.y, amount });
  }

  function hurt(events, h, damage) {
    if (h.invulnerable) return;
    const amount = Math.max(1, damage - h.def);
    h.hp = Math.max(0, h.hp - amount);
    h.hurt = 0.18;
    h.invulnerable = 0.95;
    events.push({ type: 'hurt', x: h.x, y: h.y, amount });
  }

  function attack(s, input, dt, events) {
    const h = s.hero;
    h.cooldown = tick(h.cooldown, dt * (input.attack ? 1.25 : 1));
    if (h.cooldown) return;
    const melee = s.role === 'fighter';
    const range = melee ? 89 : 305;
    let target, nearest = Infinity;
    for (const e of s.enemies) {
      const d = distance(e, h);
      if (d < nearest && d <= range + e.r) {
        nearest = d;
        target = e;
      }
    }
    if (!target && !input.attack) {
      if (h.aimY) h.aimY = Math.sign(h.aimY) * tick(Math.abs(h.aimY), dt * 7);
      return;
    }
    let angle = target ? Math.atan2(target.y - h.y, target.x - h.x) :
      h.moving ? Math.atan2(input.y || 0, input.x || 0) : h.face > 0 ? 0 : Math.PI;
    if (!melee) {
      // 接近垂直时保持原朝向，避免目标穿过中线时反复翻身。
      const lateral = Math.cos(angle);
      if (Math.abs(lateral) > 0.05) h.face = Math.sign(lateral);
      const muzzle = gunnerMuzzle(h);
      if (target && nearest > distance(h, muzzle)) angle = Math.atan2(target.y - muzzle.y, target.x - muzzle.x);
      h.aimY = Math.sin(angle);
      h.cooldown = 0.235;
      const rim = { x: muzzle.x + 9 * Math.cos(angle), y: muzzle.y + 9 * h.aimY };
      events.push({ type: 'attack', ...rim, angle });
      shoot(s, rim, angle, false);
      return;
    }
    if (target) h.face = target.x >= h.x ? 1 : -1;
    h.cooldown = target ? 0.57 : 0.25;
    events.push({ type: 'attack', x: h.x, y: h.y, angle });
    for (const e of s.enemies) {
      const facing = (e.x - h.x) * Math.cos(angle) + (e.y - h.y) * Math.sin(angle);
      if (facing >= -e.r && distance(h, e) <= range + e.r) hit(events, e, h.atk);
    }
  }

  function projectiles(s, dt, events) {
    s.shots = s.shots.filter(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0 || p.x > WIDTH || p.y < TOP || p.y > HEIGHT) return false;
      if (s.rocks.some(rock => distance(p, rock) < rock.r)) return false;
      if (p.enemy) {
        if (distance(p, s.hero) > s.hero.r + 9) return true;
        hurt(events, s.hero, p.damage);
      } else {
        const target = s.enemies.find(e => e.hp > 0 && distance(p, e) <= e.r + 6);
        if (!target) return true;
        hit(events, target, p.damage);
      }
      return false;
    });
  }

  function rewards(s, input, dt, events) {
    const h = s.hero;
    s.enemies = s.enemies.filter(e => {
      if (e.hp > 0) return true;
      const { x, y, type } = e;
      s.kills++;
      h.xp += types[type].xp;
      events.push({ type: 'kill', x, y, enemy: type });
      if (type === 'gift') {
        s.gold += 8;
        events.push({ type: 'gold', x, y, amount: 8 });
      }
      if (type === 'boss' || s.kills === 4 || random(s) < 0.08) s.chests.push({ x, y, life: 6 });
      if (h.xp >= 100) {
        h.xp -= 100;
        h.level++;
        s.pending.push('level');
        events.push({ type: 'level', x: h.x, y: h.y });
      }
      return false;
    });
    const population = 10 + Math.floor(s.elapsed / 20) + Number(s.enemies.some(e => e.type === 'boss'));
    while (s.enemies.length < population) spawn(s);
    s.chests = s.chests.filter(chest => {
      chest.life -= dt;
      if (chest.life <= 0) return false;
      if (distance(h, chest) > (input.interact ? 100 : 50)) return true;
      s.pending.push('chest');
      events.push({ type: 'chest', x: chest.x, y: chest.y });
      return false;
    });
  }

  function update(s, input, dt, events) {
    const h = s.hero;
    const before = s.elapsed;
    s.elapsed = Math.min(DURATION, s.elapsed + dt);
    if (before < 5 && s.elapsed >= 5 - 1e-9) {
      s.elapsed = Math.max(5, s.elapsed);
      const boss = spawn(s, true);
      events.push({ type: 'boss', x: boss.x, y: boss.y });
    }
    h.hurt = tick(h.hurt, dt);
    h.invulnerable = tick(h.invulnerable, dt);
    const dx = input.x || 0, dy = input.y || 0;
    const speed = h.speed * dt / Math.max(1, Math.hypot(dx, dy));
    h.moving = Boolean(dx || dy);
    if (dx && (s.role === 'fighter' || !h.cooldown)) h.face = Math.sign(dx);
    if (h.moving) move(s, h, dx * speed, dy * speed);
    chase(s, dt);
    attack(s, input, dt, events);
    projectiles(s, dt, events);
    for (const e of s.enemies) {
      if (e.hp > 0 && e.type !== 'gift' && distance(h, e) < h.r + e.r) {
        hurt(events, h, types[e.type].damage);
      }
    }
    rewards(s, input, dt, events);
    if (h.hp === 0 || s.elapsed >= DURATION - 1e-9) {
      s.result = h.hp > 0 ? 'won' : 'lost';
      if (s.result === 'won') s.elapsed = DURATION;
      s.gold += s.result === 'won' ? 180 : Math.floor(s.elapsed);
      s.pending.length = 0;
    }
  }

  function step(s, input, dt) {
    const events = [];
    // 把长帧拆成小步，避免掉帧时穿过障碍。
    while (dt > 1e-9 && !s.result && !s.pending.length) {
      const frame = Math.min(dt, 1 / 60);
      update(s, input, frame, events);
      dt -= frame;
    }
    return events;
  }

  function choose(s, stat) {
    if (!s.pending.length || s.result || !['atk', 'def', 'speed'].includes(stat)) return false;
    s.hero[stat] += { atk: 5, def: 3, speed: 25 }[stat];
    s.pending.shift();
    return true;
  }

  function valid(s) {
    const between = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
    const integer = (v, min, max) => Number.isInteger(v) && between(v, min, max);
    const list = (v, limit, check) => Array.isArray(v) && v.length <= limit && v.every(check);
    const inside = (o, r = 0) => o && between(o.x, r, WIDTH - r) && between(o.y, TOP + r, HEIGHT - r);
    const alive = o => o && Number.isInteger(o.r) && inside(o, o.r) &&
      Number.isInteger(o.maxHp) && integer(o.hp, 1, o.maxHp) &&
      between(o.hurt, 0, 1) && between(o.cooldown, 0, 2);
    const h = s?.hero;
    return Boolean(s && ['fighter', 'gunner'].includes(s.role) && s.result === null &&
      between(s.elapsed, 0, DURATION) && s.elapsed < DURATION && integer(s.seed, 0, 0xffffffff) &&
      integer(s.kills, 0, 1500) && integer(s.gold, 0, 8 * s.kills) &&
      alive(h) && h.r === 28 && integer(h.maxHp, 100, 150) && integer(h.level, 1, 200) &&
      integer(h.xp, 0, 99) && integer(h.atk, 10, 1000) && integer(h.def, 0, 500) &&
      integer(h.speed, 220, 5000) && [1, -1].includes(h.face) &&
      (h.aimY === undefined || between(h.aimY, -1, 1)) &&
      typeof h.moving === 'boolean' && between(h.invulnerable, 0, 1) &&
      list(s.pending, 100, p => p === 'level' || p === 'chest') &&
      list(s.rocks, rocks.length, (o, i) => o && o.x === rocks[i].x && o.y === rocks[i].y &&
        o.r === rocks[i].r) && s.rocks.length === rocks.length &&
      list(s.enemies, 13, e => alive(e) && typeof e.type === 'string' && Object.hasOwn(types, e.type) &&
        types[e.type].r === e.r && types[e.type].hp === e.maxHp && integer(e.patrol, -2, 2)) &&
      s.enemies.length >= 10 && s.enemies.filter(e => e.type === 'boss').length <= 1 &&
      list(s.chests, 100, c => inside(c) && between(c.life, 0, 6)) &&
      list(s.shots, 100, p => inside(p) && typeof p.enemy === 'boolean' &&
        integer(p.damage, 1, 1000) && between(p.vx, -645, 645) && between(p.vy, -645, 645)));
  }

  return { create, step, choose, valid, gunnerMuzzle };
})();

if (typeof module !== 'undefined') module.exports = CapooEngine;
