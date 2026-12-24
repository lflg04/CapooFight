const CapooAudio = (() => {
  let context, output, music, timer;
  let unlocked = false, muted = false, scene = 'menu';
  let score = 'menu', step = 0, nextTime = 0;
  const lastPlayed = new Map();

  // 每小节先记一个低音，再记八个旋律音。音高用 MIDI 音符编号表示，0 表示休止。
  const bars = {
    menu: [
      [48, 76, 0, 79, 0, 81, 79, 0, 76],
      [45, 72, 0,  0, 0,  0, 76, 0,  0],
      [41, 74, 0, 77, 0, 81,  0, 79, 77],
      [43, 74, 0,  0, 0,  0,  0, 71, 74],
      [48, 76, 0, 79, 0, 84,  0,  0, 79],
      [45, 81, 0, 76, 0,  0,  0,  0, 72],
      [43, 74, 0, 79, 0, 76,  0, 74,  0],
      [48, 72, 0,  0, 0,  0,  0,  0,  0],
    ],
    battle: [
      [48, 76, 0, 79, 81,  0, 79,  0, 76],
      [43, 74, 0,  0, 71, 74,  0, 79,  0],
      [45, 76, 0, 72, 76,  0, 81,  0, 79],
      [41, 77, 0,  0, 72,  0,  0, 74,  0],
      [48, 76, 0, 79, 81,  0, 84,  0, 79],
      [43, 83, 0,  0, 79, 74,  0,  0,  0],
      [41, 81, 0, 79, 77,  0, 76,  0, 72],
      [43, 74, 0,  0, 79,  0,  0,  0, 74],
    ],
  };
  const hz = midi => 440 * 2 ** ((midi - 69) / 12);

  function note(bus, time, pitch, length, volume, wave = 'sine', endPitch = pitch) {
    const osc = context.createOscillator();
    const envelope = context.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz(pitch), time);
    osc.frequency.exponentialRampToValueAtTime(hz(endPitch), time + length);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(volume, time + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(envelope);
    envelope.connect(bus);
    osc.start(time);
    osc.stop(time + length);
  }

  // 按音频时钟调度，避免掉帧改变节奏。
  function schedule() {
    const now = context.currentTime;
    const battle = score === 'battle';
    const eighth = 30 / (battle ? 134 : 96);
    nextTime = Math.max(nextTime, now);
    while (nextTime < now + 0.12) {
      const bar = bars[score][Math.floor(step / 8)];
      const beat = step % 8;
      const melody = bar[beat + 1];
      if (melody) note(music, nextTime, melody, eighth * 1.9, 0.036);
      if (beat % 4 === 0) {
        note(music, nextTime, bar[0] + (beat === 4 ? 7 : 0), eighth * 2.6, 0.055, 'triangle');
      } else if (beat % 4 === 2) {
        note(music, nextTime, bar[0] + 12, eighth * 0.9, 0.029, 'triangle');
      }
      step = (step + 1) % (bars[score].length * 8);
      nextTime += eighth;
    }
  }

  function sync() {
    if (!context) return;
    const audible = !muted && !document.hidden;
    output.gain.setTargetAtTime(audible ? 1 : 0, context.currentTime, 0.01);
    const running = audible && scene !== 'quiet' && context.state === 'running';
    if (music && (!running || scene !== score)) {
      clearInterval(timer);
      music.gain.setTargetAtTime(0, context.currentTime, 0.02);
      music = null;
    }
    if (running && !music) {
      if (scene !== score) step = 0;
      score = scene;
      music = context.createGain();
      music.connect(output);
      nextTime = context.currentTime + 0.05;
      schedule();
      timer = setInterval(schedule, 50);
    }
  }

  function unlock() {
    unlocked = true;
    if (muted || document.hidden) return;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        const audio = new Audio();
        output = audio.createGain();
        output.connect(audio.destination);
        context = audio;
        context.onstatechange = sync;
        sync();
      }
      if (context.state !== 'running') context.resume()?.catch(() => {});
    } catch {
      // 浏览器禁用音频时仍可静音游玩。
    }
  }

  // 各项依次为起始音高、结束音高、时长、峰值增益、最短触发间隔。
  const slides = {
    click:  [74, 82, 0.09, 0.075, 0.05],
    attack: [64, 37, 0.13, 0.056, 0.12],
    shoot:  [77, 57, 0.10, 0.036, 0.13],
    hit:    [50, 42, 0.09, 0.060, 0.13],
    hurt:   [56, 32, 0.32, 0.115, 0.22],
    kill:   [63, 84, 0.16, 0.050, 0.16],
  };
  const chimes = {
    start: [67, 72, 76, 79],
    gold: [83, 88],
    chest: [72, 79, 84],
    level: [76, 79, 84, 88],
    boss: [48, 47, 41, 40],
    won: [72, 76, 79, 84, 79, 84, 88],
    lost: [72, 69, 65, 64, 60],
    upgrade: [67, 76, 79],
  };

  function play(name) {
    if (!context || muted || document.hidden) return;
    const now = context.currentTime;
    const slide = slides[name];
    const previous = lastPlayed.get(name) ?? -Infinity;
    if (now - previous < (slide ? slide[4] : 0.25)) return;
    lastPlayed.set(name, now);
    if (slide) {
      const [from, to, length, peak] = slide;
      note(output, now, from, length, peak, 'triangle', to);
    } else if (chimes[name]) {
      const slow = ['boss', 'won', 'lost'].includes(name);
      chimes[name].forEach((pitch, i) => {
        note(output, now + i * (slow ? 0.15 : 0.08), pitch, slow ? 0.48 : 0.3, 0.086, 'triangle');
      });
    }
  }

  function setMuted(value) {
    muted = value;
    if (!muted && unlocked) unlock();
    sync();
  }

  function setScene(value) {
    if (scene === value) return;
    scene = value;
    sync();
  }

  document.addEventListener('visibilitychange', () => {
    if (unlocked && !document.hidden) unlock();
    sync();
  });
  return { unlock, setMuted, setScene, play };
})();
