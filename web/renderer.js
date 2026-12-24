const capooImages = {
  'ModeFighter-right1': 'ImagesForCapoo/ModeFighter-right1.png',
  'ModeFighter-right2': 'ImagesForCapoo/ModeFighter-right2.png',
  'ModeFighter-right3': 'ImagesForCapoo/ModeFighter-right3.png',
  'ModeFighter-right4': 'ImagesForCapoo/ModeFighter-right4.png',
  'ModeGunner-right': 'ImagesForCapoo/ModeGunner-right.png',
  enemy1: 'ImagesForCapoo/enemy1.png',
  'enemy1-hitted': 'ImagesForCapoo/enemy1-hitted.png',
  enemy2: 'ImagesForCapoo/enemy2.png',
  'enemy2-hitted': 'ImagesForCapoo/enemy2-hitted.png',
  enemy3: 'ImagesForCapoo/enemy3.png',
  'boss-right': 'ImagesForCapoo/boss-right.png',
  obsroc: 'ImagesForCapoo/obsroc.png',
  obsrock1: 'ImagesForCapoo/obsrock1.png',
  Chest: 'ImagesForCapoo/Chest.png',
  WinWidBackground: 'ImagesForCapoo/WinWidBackground.png',
  LoseWidgetBackground: 'ImagesForCapoo/LoseWidgetBackground.png',
  meadow: 'web/art/meadow.webp',
};

// 窄屏上视口跟随角色，世界坐标不变。
function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const sprites = {};
  const ready = Promise.all(Object.entries(capooImages).map(([name, src]) => new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(true);
    image.onerror = () => resolve(false);
    image.src = src;
    sprites[name] = image;
  }))).then(results => results.every(Boolean));

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const ink = '#1a2e47';
  let viewWidth, effects, swing;

  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!height) return;
    const resolution = Math.min(window.devicePixelRatio || 1, 2, 2400 / width);
    canvas.width = Math.round(width * resolution);
    canvas.height = Math.round(height * resolution);
    viewWidth = Math.min(1200, 675 * width / height);
    ctx.setTransform(canvas.width / viewWidth, 0, 0, canvas.height / 675, 0, 0);
  }

  function reset() {
    effects = [];
    swing = null;
    resize();
  }

  function sprite(name, x, y, height, facing = 1, angle = 0, anchorX = .5, anchorY = .5) {
    const image = sprites[name];
    const width = height * image.naturalWidth / image.naturalHeight;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.rotate(angle);
    ctx.drawImage(image, -width * anchorX, -height * anchorY, width, height);
    ctx.restore();
  }

  function oval(x, y, rx, ry, color = '#46743155') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function label(text, x, y, color, size) {
    ctx.font = '900 ' + size + 'px "Avenir Next", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = ink;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawGunner(hero, time, motion, lift, sway) {
    const muzzle = CapooEngine.gunnerMuzzle(hero);
    const age = swing ? time - swing.time : Infinity;
    const angle = swing?.angle ?? 0;
    const bob = Math.min(1, age / .16);
    const kick = motion * 4 * Math.min(age / .03, 1) * (1 - bob) ** 2;
    const x = muzzle.x - kick * Math.cos(angle);
    const y = muzzle.y - kick * Math.sin(angle) - lift * bob;
    const tilt = -.14 + .4 * (hero.aimY ?? 0) + sway * bob - kick * .02;
    // 右向原图的炮口圆心在 (70, 66)，翻转和俯仰都绕它进行。
    sprite('ModeGunner-right', x, y, 63, hero.face, tilt, 70 / 134, 66 / 118);
    if (motion && age < .065) {
      const glow = 1 - age / .065;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalAlpha *= glow;
      oval(6, 0, 7 + 9 * glow, 7, '#ffae26');
      oval(5, 0, 5 + 6 * glow, 4, '#fff9aa');
      ctx.restore();
    }
  }

  function drawHero(hero, fighter, time, motion) {
    const { x, y, invulnerable, moving } = hero;
    const phase = fighter && swing ? (time - swing.time) / .24 : 1;
    const stride = Math.sin(time * 18) * motion;
    const lift = moving ? Math.abs(stride) * 5 : Math.sin(time * 4) * 1.5 * motion;
    const sway = moving ? stride * .065 : 0;
    oval(x, y + 22, 33, 9);
    ctx.save();
    if (invulnerable && Math.sin(24 * time) > 0) ctx.globalAlpha = .58;
    if (fighter) {
      const frame = phase < 1 ? 2 + Math.floor(phase * 3) : 1;
      const face = phase < 1 ? (Math.cos(swing.angle) >= 0 ? 1 : -1) : hero.face;
      sprite('ModeFighter-right' + frame, x, y - 4 - lift, 63, face, sway);
    } else {
      drawGunner(hero, time, motion, lift, sway);
    }
    ctx.restore();
    if (fighter && phase < 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(swing.angle + (phase - .5) * motion);
      ctx.globalAlpha = 1 - phase * phase;
      ctx.beginPath();
      ctx.arc(0, 0, 83 + phase * 14, -1.46, 1.46);
      ctx.quadraticCurveTo(114, 0, 10, -86);
      ctx.fillStyle = '#ffffed';
      ctx.strokeStyle = '#ffcd39';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
    if (time < 3) {
      ctx.save();
      ctx.translate(x, y - 53 - lift);
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(9, -6);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.fillStyle = '#ffdf3c';
      ctx.fill();
      ctx.restore();
    }
  }

  function drawEnemy(enemy, hero, time, motion) {
    const { x, y, r, type, hp, maxHp, hurt } = enemy;
    const boss = type === 'boss';
    const bounce = Math.sin(time * (boss ? 5 : 12) + x * .02 + y * .01) * motion;
    const kind = { basic: 'enemy1', elite: 'enemy2', gift: 'enemy3', boss: 'boss-right' }[type];
    const name = hurt && !boss && type !== 'gift' ? kind + '-hitted' : kind;
    oval(x, y + r * .82, r * .96, r * .26);
    ctx.save();
    if (hurt && boss) ctx.globalAlpha = .65;
    sprite(name, x, y - 3 - 4 * Math.abs(bounce), r * 2.08, x < hero.x ? 1 : -1, bounce * .085);
    ctx.restore();
    if (boss || hp < maxHp) {
      const width = boss ? 95 : 42;
      const yBar = y - r - 19;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.roundRect(x - width / 2 - 2, yBar - 2, width + 4, 9, 5);
      ctx.fill();
      ctx.fillStyle = boss ? '#ff4756' : '#ff9746';
      ctx.beginPath();
      ctx.roundRect(x - width / 2, yBar, Math.max(1, width * hp / maxHp), 5, 3);
      ctx.fill();
      if (boss) label('BOSS', x, yBar - 6, '#fff3c9', 15);
    }
  }

  function drawShot(shot) {
    ctx.save();
    ctx.translate(shot.x, shot.y);
    ctx.rotate(Math.atan2(shot.vy, shot.vx));
    oval(-6, 0, 20, 6, shot.enemy ? '#a230ffaa' : '#ff8b1bad');
    oval(0, 0, 11, 10, shot.enemy ? '#401765' : '#b8550f');
    oval(0, 0, 8, 7, shot.enemy ? '#d774ff' : '#ffce21');
    oval(2, -1, 4, 4, '#fff');
    ctx.restore();
  }

  function drawEffects(time, motion) {
    effects = effects.filter(e => time - e.time < .56);
    for (const e of effects) {
      const p = (time - e.time) / .56;
      ctx.save();
      ctx.globalAlpha = Math.min(1, 2 * (1 - p));
      if (e.type === 'kill') {
        for (let i = 0; i < 7; i++) {
          const angle = i * Math.PI * 2 / 7;
          const radius = 10 + p * 34 * motion;
          const size = 9 * (1 - p);
          oval(e.x + Math.cos(angle) * radius, e.y + Math.sin(angle) * radius,
            size, size, i % 2 ? '#fff' : '#ffec56');
        }
      } else {
        const gold = e.type === 'gold';
        const value = gold ? '+' + e.amount : '−' + e.amount;
        const color = gold ? '#ffdf39' : e.type === 'hurt' ? '#ff726b' : 'white';
        label(value, e.x, e.y - (gold ? 45 : 23) - p * 42 * motion, color, gold ? 25 : 21);
      }
      ctx.restore();
    }
  }

  function draw(state, events = []) {
    const { hero, elapsed, role } = state;
    for (const event of events) {
      if (event.type === 'attack') swing = { ...event, time: elapsed };
      if (['hit', 'hurt', 'kill', 'gold'].includes(event.type)) effects.push({ ...event, time: elapsed });
    }
    const motion = reducedMotion.matches ? 0 : 1;
    const left = Math.min(1200 - viewWidth, Math.max(0, hero.x - viewWidth / 2));
    ctx.save();
    ctx.translate(-left, 0);
    ctx.drawImage(sprites.meadow, 0, 0, 1200, 675);
    for (const [i, rock] of state.rocks.entries()) {
      const { x, y, r } = rock;
      oval(x, y + r * .56, r * 1.21, r * .34);
      sprite(i % 2 ? 'obsroc' : 'obsrock1', x, y - 3, r * 1.7);
    }
    for (const c of state.chests) {
      const lift = Math.sin(elapsed * 5) * motion;
      oval(c.x, c.y, 33 + lift * 4, 27 + lift * 4, '#fff394b0');
      sprite('Chest', c.x, c.y - 6 - lift * 4, 44);
      label(Math.ceil(c.life), c.x, c.y - 33, '#ffe566', 16);
    }
    for (const e of state.enemies) drawEnemy(e, hero, elapsed, motion);
    drawHero(hero, role === 'fighter', elapsed, motion);
    for (const shot of state.shots) drawShot(shot);
    drawEffects(elapsed, motion);
    if (hero.hurt) {
      ctx.strokeStyle = 'rgba(255,72,60,' + hero.hurt * 3 + ')';
      ctx.lineWidth = 25;
      ctx.strokeRect(left, 0, viewWidth, 675);
    }
    ctx.restore();
  }
  return { ready, reset, resize, draw };
}
