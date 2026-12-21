let ctx: AudioContext | undefined;
export const sound = {
  enabled: true,
  play(name: string, x = 0, z = 0, speed = 4) {
    if (!sound.enabled || !window.AudioContext) return;
    const a = (ctx ??= new AudioContext());
    if (a.state == "suspended") void a.resume();
    const t = a.currentTime;
    const pan = a.createPanner();
    pan.panningModel = "equalpower";
    pan.positionX.value = x * 2;
    pan.positionZ.value = z - 2;
    pan.connect(a.destination);
    const hz: Record<string, number> = {
      serve: 395,
      smash: 270,
      hit: 485,
      bounce: 710,
      net: 167,
      floor: 138,
      score: 660,
      click: 870,
    };
    const noise =
        name == "swing" || name == "net" || name == "miss" || name == "crowd",
      duration =
        name == "crowd" ? 1.5 : name == "score" ? 0.29 : noise ? 0.14 : 0.086;
    const g = a.createGain();
    g.connect(pan);
    g.gain.value = noise
      ? 0.065
      : name == "click"
        ? 0.065
        : Math.min(0.42, 0.055 * speed);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    if (noise) {
      const buf = a.createBuffer(
          1,
          Math.floor(a.sampleRate * duration),
          a.sampleRate,
        ),
        samples = buf.getChannelData(0);
      for (let j = 0; j < samples.length; j++)
        samples[j] = Math.random() * 2 - 1;
      const src = a.createBufferSource(),
        filter = a.createBiquadFilter();
      src.buffer = buf;
      filter.frequency.value = name == "net" ? 3400 : 825;
      src.connect(filter).connect(g);
      src.start();
      return;
    }
    const o = a.createOscillator();
    o.type = "triangle";
    o.frequency.value =
      (hz[name] || 440) * (0.92 + speed * 0.022 + Math.random() * 0.04);
    o.frequency.exponentialRampToValueAtTime(
      o.frequency.value * (name == "score" ? 1.5 : 0.58),
      t + duration * 0.5,
    );
    o.connect(g);
    o.start();
    o.stop(t + duration);
    if (name == "serve") sound.play("swing", x, z);
    if (name == "score") sound.play("crowd");
  },
};
