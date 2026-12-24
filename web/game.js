(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const panel = $('#panel'), contents = $('#contents'), battle = $('#battle');
  const renderer = createRenderer($('#world'));
  const audio = CapooAudio;
  const controls = new Set();
  const holds = new Map();
  const hud = Object.fromEntries(['hp', 'health', 'level', 'xp', 'timer', 'kills', 'gold', 'notice']
    .map(id => [id, $('#' + id)]));
  const roles = {
    fighter: { name: '战士', image: 'ModeFighter-right1', skill: '挥剑横扫近处的敌人' },
    gunner: { name: '枪手', image: 'ModeGunner-right', skill: '远距离瞄准最近的敌人' },
  };
  const stats = {
    hp: { icon: 'heart', name: '生命上限', amount: 10 },
    atk: { icon: 'atk', name: '攻击力', amount: 2, boost: 5 },
    def: { icon: 'def', name: '防御力', amount: 1, boost: 3 },
    speed: { icon: 'speed', name: '移动速度', amount: 10, boost: 25 },
  };
  const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
  const picture = name => `<img src="${capooImages[name]}" alt="">`;
  const clock = seconds => '00:' + String(Math.ceil(seconds)).padStart(2, '0');
  let game = null, screen = 'home', drag = null, previousTime, frame;
  let runId;
  const copyState = state => JSON.parse(JSON.stringify(state));
  let noticeUntil = 0;
  const stick = $('#stick');

  // 部分浏览器会限制本地文件访问存储空间。
  const storageKey = 'capoofight.web.v1';
  let storageOK = true;
  function readData() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey));
    } catch {
      storageOK = false;
    }
    const profile = {
      coins: Number.isSafeInteger(saved?.coins) && saved.coins >= 0 ? saved.coins : 0,
      muted: saved?.muted === true,
      upgrades: {},
      slots: [0, 1, 2].map(i => {
        const slot = saved?.slots?.[i];
        return slot && Number.isFinite(slot.date) && Number.isSafeInteger(slot.runId) &&
          Number.isSafeInteger(slot.paid) && slot.paid >= 0 && CapooEngine.valid(slot.state) ? slot : null;
      }),
    };
    for (const id of Object.keys(stats)) {
      const n = saved?.upgrades?.[id];
      profile.upgrades[id] = Number.isInteger(n) && n >= 0 && n <= 5 ? n : 0;
    }
    return profile;
  }
  const profile = readData();

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(profile));
      storageOK = true;
    } catch {
      storageOK = false;
    }
    $('#balance').textContent = profile.coins;
  }

  function clearInput() {
    controls.clear();
    holds.clear();
    drag = null;
    stick.hidden = true;
    battle.classList.remove('dragging');
    for (const el of document.querySelectorAll('[data-hold]')) el.classList.remove('held');
  }

  function show(name, title, body, closeable = true) {
    screen = name;
    cancelAnimationFrame(frame);
    clearInput();
    audio.setScene(game ? 'quiet' : 'menu');
    panel.dataset.view = name;
    $('#panel-title').textContent = title;
    $('#panel [data-action="back"]').hidden = !closeable;
    contents.innerHTML = body;
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
    const first = contents.querySelector('button:enabled') || $('#panel [data-action="back"]');
    first.focus({ preventScroll: true });
    refreshTools();
  }

  function home() {
    cancelAnimationFrame(frame);
    clearInput();
    screen = 'home';
    game = null;
    panel.close();
    battle.hidden = true;
    $('#home').hidden = false;
    audio.setScene('menu');
    refreshTools();
  }

  function chooseRole() {
    const cards = Object.entries(roles).map(([id, role]) => `
      <button class="card" data-action="new" data-value="${id}">
        <span class="portrait">${picture(role.image)}</span>
        <b>${role.name}</b><small>${role.skill}</small>
      </button>`).join('');
    show('roles', '选择角色', `
      <p>坚持 <strong>55 秒</strong> 就能获胜！</p>
      <div class="cards">${cards}</div>
      <p class="tip">用 WASD、方向键或拖动屏幕移动，咖波会自动攻击。</p>`);
  }

  function help() {
    show('help', '玩法说明', `
      <p>躲开敌人和弹幕，坚持 <strong>55 秒</strong>。第 5 秒，Boss 会加入战斗。</p>
      <div class="instructions">
        <p>${icon('speed')}<span><b>移动</b>　WASD、方向键或在战场上拖动。</span></p>
        <p>${icon('atk')}<span><b>攻击</b>　自动瞄准敌人，按住 J 加快攻击。</span></p>
        <p>${picture('Chest')}<span><b>强化</b>　升级或靠近宝箱可选一次强化。按 K 能开更远的宝箱。</span></p>
        <p>${icon('coin')}<span><b>金币</b>　击败绿色小鸡和完成战斗可获得金币，在商店永久强化两种角色。</span></p>
        <p>${icon('disk')}<span><b>存档</b>　点击暂停或按 Esc，选择存档位保存进度。</span></p>
      </div>
      <button class="btn primary" data-action="roles">开始游戏</button>`);
  }

  function slots(saving) {
    const list = profile.slots.map((slot, i) => {
      let label = '空存档';
      if (slot) {
        const { role, hero, elapsed } = slot.state;
        const date = new Date(slot.date).toLocaleString('zh-CN', { hour12: false });
        label = `<b>${roles[role].name} Lv.${hero.level}　剩余 ${clock(55 - elapsed)}</b>
          <small>${date}${slot.paid ? ' · 已结算 ' + slot.paid + ' 金币' : ''}</small>`;
      }
      return `<button class="row slot" data-action="${saving ? 'write' : 'restore'}" data-value="${i}"
        ${!saving && !slot ? 'disabled' : ''}>
        <b>${i + 1}</b><span>${label}</span>${icon(saving ? 'disk' : 'play')}
      </button>`;
    }).join('');
    show(saving ? 'save' : 'load', saving ? '保存并退出' : '读取存档',
      `<div class="rows">${list}</div><p class="tip">${!storageOK ? '浏览器存储不可用，存档只在当前页面有效。' :
        saving ? '保存后会回到主菜单。' : '在战斗中暂停，即可保存到当前浏览器。'}</p>`);
  }

  function paidForRun() {
    return profile.slots.find(slot => slot?.runId === runId)?.paid || 0;
  }

  function save(i) {
    profile.slots[i] = { state: copyState(game), date: Date.now(), runId, paid: paidForRun() };
    persist();
    if (!storageOK) {
      show('save-error', '无法写入浏览器', `
        <p>存档只能保留到页面关闭或刷新。你可以继续战斗，或暂存并返回主菜单。</p>
        <div class="actions"><button class="btn primary" data-action="resume">继续战斗</button>
        <button class="btn" data-action="home">暂存并返回</button></div>`);
    } else {
      home();
    }
  }

  function shop() {
    const list = Object.entries(stats).map(([id, stat]) => {
      const rank = profile.upgrades[id], price = 20 * (rank + 1);
      const max = rank >= 5;
      const disabled = max || profile.coins < price;
      return `<div class="row">
        ${icon(stat.icon)}<span><b>${stat.name} +${stat.amount}</b><small>等级 ${rank} / 5</small></span>
        <button class="btn primary" data-action="buy" data-value="${id}" ${disabled ? 'disabled' : ''}
          aria-label="强化${stat.name}">${max ? '已满级' : icon('coin') + price}</button>
      </div>`;
    }).join('');
    show('shop', '强化商店', `
      <p class="funds">${icon('coin')}${profile.coins}</p>
      <div class="rows">${list}</div>
      <p class="tip">${storageOK ? '永久强化对下一局的两种角色都生效。' : '存储不可用，强化只在当前页面有效。'}</p>`);
  }

  function buy(id) {
    const rank = profile.upgrades[id], price = 20 * (rank + 1);
    if (rank >= 5 || profile.coins < price) return;
    profile.coins -= price;
    profile.upgrades[id]++;
    persist();
    audio.play('upgrade');
    shop();
    const item = contents.querySelector(`[data-value="${id}"]`);
    item.closest('.row').classList.add('purchased');
    if (!item.disabled) item.focus({ preventScroll: true });
  }

  function pause() {
    if (!game || game.result || game.pending.length) return;
    const h = game.hero;
    show('pause', '已暂停', `
      <p>${roles[game.role].name} Lv.${h.level}　·　剩余 ${clock(55 - game.elapsed)}</p>
      <div class="attributes">${icon('atk')}${h.atk}${icon('def')}${h.def}${icon('speed')}${h.speed}</div>
      <div class="actions">
        <button class="btn primary" data-action="resume">${icon('play')}继续战斗</button>
        <button class="btn" data-action="save">${icon('disk')}保存并退出</button>
        <button class="text-button" data-action="quit">放弃本局</button>
      </div>
      <div class="tools">
        <button class="round" data-action="audio"></button>
        <button class="round" data-action="full"></button>
      </div>`);
  }

  function buffs() {
    const choices = ['atk', 'def', 'speed'].map(id => {
      const stat = stats[id], n = game.hero[id];
      return `<button class="row" data-action="boost" data-value="${id}">
        ${icon(stat.icon)}<span><b>${stat.name} +${stat.boost}</b></span>
        <strong>${n} → ${n + stat.boost}</strong></button>`;
    }).join('');
    show('buff', game.pending[0] === 'level' ? '升到 Lv.' + game.hero.level + '！' : '打开宝箱！',
      `<p>选择一项本局强化</p><div class="rows">${choices}</div>`, false);
  }

  function finish() {
    const won = game.result === 'won';
    // 同一局的多个存档共享已结算金额，重玩只补差额。
    const paid = paidForRun();
    const earned = Math.max(0, game.gold - paid);
    profile.coins += earned;
    for (const slot of profile.slots) {
      if (slot?.runId === runId) slot.paid += earned;
    }
    persist();
    audio.play(game.result);
    show('result', won ? '生存成功！' : '咖波倒下了', `
      <div class="ending">${picture(won ? 'WinWidBackground' : 'LoseWidgetBackground')}</div>
      <div class="summary">
        <span>存活<b>${Math.floor(game.elapsed)} 秒</b></span>
        <span>击败<b>${game.kills}</b></span>
        <span>金币<b>${icon('coin')}+${earned}</b></span>
      </div>
      ${paid ? '<p>这局已结算 ' + paid + ' 金币，重玩只补发更多赚到的金币。</p>' : ''}
      ${storageOK ? '' : '<p>浏览器存储不可用，金币只在当前页面有效。</p>'}
      <div class="actions">
        <button class="btn primary" data-action="again">再来一局</button>
        <button class="btn" data-action="home">返回主菜单</button>
      </div>`, false);
  }

  function back() {
    switch (screen) {
      case 'buff': return;
      case 'pause': resume(); break;
      case 'save': case 'save-error': case 'quit': pause(); break;
      case 'overwrite': slots(true); break;
      default: home();
    }
  }

  function refreshTools() {
    $('#balance').textContent = profile.coins;
    const full = Boolean(document.fullscreenElement);
    for (const button of document.querySelectorAll('[data-action="audio"], [data-action="full"]')) {
      const sound = button.dataset.action === 'audio';
      button.hidden = !sound && !document.fullscreenEnabled;
      button.innerHTML = icon(sound ? (profile.muted ? 'muted' : 'sound') : (full ? 'small' : 'full'));
      button.title = sound ? (profile.muted ? '开启声音' : '静音') : (full ? '退出全屏' : '全屏');
      button.setAttribute('aria-label', button.title);
    }
  }

  function notice(text, duration) {
    hud.notice.textContent = text;
    noticeUntil = game.elapsed + duration;
  }

  function draw(events) {
    renderer.draw(game, events);
    const { hero, kills, gold, elapsed } = game;
    const values = {
      health: hero.hp + ' / ' + hero.maxHp, level: 'Lv.' + hero.level,
      timer: clock(55 - elapsed), kills, gold,
    };
    for (const [id, value] of Object.entries(values)) {
      if (hud[id].textContent !== String(value)) hud[id].textContent = value;
    }
    hud.timer.classList.toggle('hurry', elapsed >= 45);
    hud.hp.style.width = hero.hp / hero.maxHp * 100 + '%';
    hud.xp.style.width = hero.xp + '%';
    hud.notice.hidden = elapsed >= noticeUntil;
  }

  async function start(state, id = Date.now()) {
    if (!(await renderer.ready)) {
      show('error', '素材加载失败', '<p>请确认网页与 ImagesForCapoo、web 文件夹在同一目录，然后刷新页面。</p>');
      return;
    }
    game = state;
    runId = id;
    $('#home').hidden = true;
    battle.hidden = false;
    renderer.reset();
    noticeUntil = 0;
    if (game.elapsed < 1) notice('存活 55 秒！', 1.75);
    audio.play('start');
    draw();
    resume();
  }

  function resume() {
    if (game.pending.length) return buffs();
    screen = 'playing';
    panel.close();
    clearInput();
    audio.setScene('battle');
    previousTime = performance.now();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    if (screen !== 'playing') return;
    const dt = Math.max(0, Math.min((now - previousTime) / 1000, .1));
    previousTime = now;
    const input = {
      x: drag ? drag.x : Number(controls.has('KeyD') || controls.has('ArrowRight')) -
        Number(controls.has('KeyA') || controls.has('ArrowLeft')),
      y: drag ? drag.y : Number(controls.has('KeyS') || controls.has('ArrowDown')) -
        Number(controls.has('KeyW') || controls.has('ArrowUp')),
      attack: controls.has('KeyJ') || holds.has('attack'),
      interact: controls.has('KeyK') || holds.has('interact'),
    };
    const events = CapooEngine.step(game, input, dt);
    for (const event of events) {
      const { type } = event;
      audio.play(type === 'attack' && game.role === 'gunner' ? 'shoot' : type);
      if (type === 'boss') notice('Boss 出现了！', 1.6);
      if (type === 'kill' && event.enemy === 'boss') notice('击败 Boss！', 1.6);
    }
    draw(events);
    if (game.result) finish();
    else if (game.pending.length) buffs();
    else frame = requestAnimationFrame(tick);
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    audio.unlock();
    const { action, value } = button.dataset;
    const i = Number(value);
    if (!['audio', 'new', 'again', 'boost', 'buy'].includes(action)) audio.play('click');
    switch (action) {
      case 'roles': chooseRole(); break;
      case 'help': help(); break;
      case 'new': start(CapooEngine.create(value, profile.upgrades)); break;
      case 'again': start(CapooEngine.create(game.role, profile.upgrades)); break;
      case 'load': slots(false); break;
      case 'save': slots(true); break;
      case 'write':
        if (profile.slots[i]) {
          show('overwrite', '覆盖存档 ' + (i + 1) + '？', `
            <p>原有进度将被这一局替换。</p>
            <div class="actions">
              <button class="btn" data-action="back">取消</button>
              <button class="btn primary" data-action="confirm" data-value="${i}">确认覆盖</button>
            </div>`);
        } else save(i);
        break;
      case 'confirm': save(i); break;
      case 'restore':
        start(copyState(profile.slots[i].state), profile.slots[i].runId);
        break;
      case 'shop': shop(); break;
      case 'buy': buy(value); break;
      case 'boost':
        if (CapooEngine.choose(game, value)) {
          audio.play('upgrade');
          resume();
        }
        break;
      case 'pause': pause(); break;
      case 'resume': resume(); break;
      case 'quit':
        show('quit', '放弃本局？', `
          <p>本局进度和未结算的金币将丢失。</p>
          <div class="actions">
            <button class="btn primary" data-action="resume">继续战斗</button>
            <button class="btn" data-action="home">确认放弃</button>
          </div>`);
        break;
      case 'home': home(); break;
      case 'back': back(); break;
      case 'audio':
        profile.muted = !profile.muted;
        audio.setMuted(profile.muted);
        audio.play('click');
        persist();
        refreshTools();
        break;
      case 'full':
        if (document.fullscreenElement) document.exitFullscreen().catch(refreshTools);
        else document.documentElement.requestFullscreen().catch(refreshTools);
        break;
    }
  });

  panel.addEventListener('cancel', event => {
    event.preventDefault();
    back();
  });
  panel.addEventListener('click', event => {
    if (event.target === panel) back();
  });
  document.addEventListener('fullscreenchange', refreshTools);
  document.addEventListener('keydown', event => {
    if (event.metaKey || event.altKey || event.ctrlKey) return;
    const code = event.code;
    if (event.repeat) {
      if (screen === 'playing') event.preventDefault();
      return;
    }
    if (screen === 'playing') {
      if (code === 'Escape' || code === 'KeyP') {
        event.preventDefault();
        pause();
      } else if (['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyJ', 'KeyK',
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        event.preventDefault();
        controls.add(code);
      }
    } else if (screen === 'pause' && ['KeyG', 'KeyP'].includes(code)) {
      resume();
    } else if (screen === 'home' && code === 'Enter' && event.target === document.body) {
      $('[data-action="roles"]').click();
    } else if (screen === 'buff' && ['Digit1', 'Digit2', 'Digit3'].includes(code)) {
      contents.querySelectorAll('button')[Number(code.at(-1)) - 1].click();
    }
  });
  document.addEventListener('keyup', event => controls.delete(event.code));

  function moveStick(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.left, dy = event.clientY - drag.top;
    const radius = stick.clientWidth / 2;
    const scale = Math.max(radius * .65, Math.hypot(dx, dy));
    drag.x = dx / scale;
    drag.y = dy / scale;
    stick.firstElementChild.style.transform =
      `translate(${drag.x * radius * .65}px,${drag.y * radius * .65}px)`;
  }

  battle.addEventListener('pointerdown', event => {
    if (screen !== 'playing' || event.button !== 0 || event.target.closest('[data-action]')) return;
    event.preventDefault();
    battle.setPointerCapture(event.pointerId);
    const held = event.target.closest('[data-hold]');
    if (held) {
      holds.set(held.dataset.hold, event.pointerId);
      held.classList.add('held');
    } else if (!drag) {
      const pad = event.target.closest('.joystick')?.getBoundingClientRect();
      const left = pad ? pad.left + pad.width / 2 : event.clientX;
      const top = pad ? pad.top + pad.height / 2 : event.clientY;
      drag = { id: event.pointerId, left, top };
      battle.classList.add('dragging');
      stick.hidden = false;
      stick.style.left = left + 'px';
      stick.style.top = top + 'px';
      moveStick(event);
    }
  });
  battle.addEventListener('pointermove', moveStick);
  battle.addEventListener('lostpointercapture', event => {
    if (event.pointerId === drag?.id) {
      drag = null;
      stick.hidden = true;
      battle.classList.remove('dragging');
    }
    for (const [name, id] of holds) {
      if (event.pointerId !== id) continue;
      holds.delete(name);
      $(`[data-hold="${name}"]`).classList.remove('held');
    }
  });

  function onLeave() {
    if (screen === 'playing') pause();
  }
  window.addEventListener('blur', onLeave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) onLeave(); });
  window.addEventListener('resize', () => {
    if (!game) return;
    renderer.resize();
    draw();
  });
  audio.setMuted(profile.muted);
  refreshTools();
})();
