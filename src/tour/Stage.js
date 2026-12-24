// The picture behind the tour: one canvas that shows stills, plays takes and moves between them without a visible cut.
const W = 3840,
  H = 2160,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  soft = (t) => t * t * (3 - 2 * t);

export class Stage {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
    this.size = this.phone ? 1920 : 3840;
    this.img = {};
    this.vid = {};
    this.best = {};
    this.films = new Map(); // films in memory, longest unused first
    this.now = { src: null, view: null };
    this.ok = {};
    this.goal = null;
    this.mini = document.createElement('canvas');
    this.mini.width = 256;
    this.mini.height = 144;
    this.mg = this.mini.getContext('2d', { willReadFrequently: true });
    this.mg.imageSmoothingQuality = 'high';
    this.layer = document.createElement('canvas');
    this.lg = this.layer.getContext('2d');
    this.anims = new Set();
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
  }
  async start(base) {
    this.base = base;
    [this.maps, this.parts] = await Promise.all(
      ['maps', 'parts'].map(async (f) => (await fetch(`${base}/${f}.json?v=${__PICTURES__}`)).json()),
    );
    this.navy = this.maps.navy;
    // what has to fit on the plan: the four suites on a small window, the whole floor with its wing on a large one
    const box = (list) => {
      const [x, y] = [0, 1].map((i) => list.flatMap((r) => r.pts.map((q) => q[i])));
      return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
    };
    this.suites = box(this.maps.rooms.filter((r) => /^10\d$/.test(r.id) || r.id === 'work'));
    this.floor = box(this.maps.rooms);
    const t = performance.now(),
      size = +(await fetch(this.file(`tower_${this.size}`)).then(async (r) => (await r.blob()).size));
    this.mbps = (size * 8) / 1e3 / Math.max(8, performance.now() - t);
    await this.image('tower');
  }
  // floor 7 shows its own plan, with the gaming zone in it
  gamesPlan(on) {
    if (!!on === !!this.games) return;
    this.games = !!on;
    for (const k of Object.keys(this.ok)) if (/^plan/.test(k)) delete this.ok[k];
  }
  // the 4K pictures are JPEG, or WebP on hosts with a size limit (tools/vercel.mjs says so in parts.json)
  file(f) {
    return `${this.base}/${f}.${this.parts.webp && /_hd\d$|_3840$/.test(f) ? 'webp' : 'jpg'}?v=${__PICTURES__}`;
  }
  image(n) {
    const f = this.games && /^plan(_|$)/.test(n) ? n.replace('plan', 'plan7') : n;
    const games = this.games;
    this.img[f] ??= new Promise((ok, no) => {
      const i = new Image();
      i.decoding = 'async';
      i.onload = () =>
        i.decode().then(
          () => ok(i),
          () => ok(i),
        );
      i.onerror = no;
      i.src = this.file(/_hd\d$|_3840$/.test(f) ? f : `${f}_${this.size}`);
    });
    return this.img[f].then((i) => {
      if (f === n || games === this.games) this.ok[n] = i;
      return i;
    });
  }
  // Two sizes of every take. The 1920 one is small and arrives first, so the first click never waits; the 4K one (tens of MB,
  // in parts) replaces it as soon as it is here. Phones and data-saver connections stay on 1920.
  video(n, big) {
    const key = n + (big ? '4k' : '');
    return (this.vid[key] ??= (async () => {
      const v = document.createElement('video'),
        name = `${n}_${big ? 3840 : 1920}.mp4`,
        get = async (f) => {
          const r = await fetch(`${this.base}/${f}?v=${__PICTURES__}`);
          if (!r.ok) throw new Error(f);
          return r.blob();
        };
      Object.assign(v, { muted: true, playsInline: true, preload: 'auto', disableRemotePlayback: true });
      v.setAttribute('playsinline', '');
      v.src = URL.createObjectURL(
        new Blob(
          big
            ? await Promise.all(Array.from({ length: this.parts[name] }, (_, i) => get(`${name}.${i}`)))
            : [await get(name)],
          { type: 'video/mp4' },
        ),
      );
      await new Promise((ok, no) => {
        v.addEventListener('canplaythrough', ok, { once: true });
        v.addEventListener('error', () => no(new Error(name)), { once: true });
        v.load();
      });
      this.best[n] = big || !this.best[n] ? v : this.best[n];
      this.keep(key, v);
      return v;
    })().catch((e) => {
      delete this.vid[key];
      throw e;
    }));
  }
  // films are heavy, so only the last few stay in memory; an older one is fetched again from the browser's cache
  keep(key, v) {
    this.films.delete(key);
    this.films.set(key, v);
    for (const [k, old] of [...this.films]) {
      if (this.films.size <= 5) break;
      if (old !== this.now.src && old !== this.now.over && old !== v) this.forget(k);
    }
  }
  forget(key) {
    const v = this.films.get(key),
      n = key.replace(/4k$/, ''),
      url = v.src;
    this.films.delete(key);
    delete this.vid[key];
    if (this.best[n] === v) delete this.best[n];
    v.pause();
    v.removeAttribute('src');
    v.load();
    URL.revokeObjectURL(url);
  }
  // leaving the page: let go of every film that is not on screen
  rest() {
    for (const k of [...this.films.keys()]) if (this.films.get(k) !== this.now.src) this.forget(k);
  }
  get big() {
    const c = navigator.connection;
    return !this.phone && !c?.saveData && this.w * this.k > 2000 && this.mbps > 80;
  }
  // each floor has its own film of sliding out; 'a' is floor 6, and stands in when a floor has none
  takeFor(level) {
    return this.maps.films?.includes(level) ? `a${level}` : 'a';
  }
  prepare(level) {
    this.video(this.takeFor(level)).catch(() => {});
  }
  spot(id) {
    return [...this.maps.rooms, ...this.maps.rooms7].find((r) => r.id === id).at;
  }
  // fetch only what the visitor can ask for next: the small version of each, then the 4K one of the first, on a fast line
  async prime(names) {
    for (const n of names) await this.video(n).catch(() => {});
    if (this.big && this.parts[`${names[0]}_3840.mp4`]) this.video(names[0], true).catch(() => {});
  }

  // ---- framing. box = the part that must stay visible; side / foot = space kept free for the panel
  resize() {
    const r = Math.min(devicePixelRatio || 1, 2),
      w = this.c.parentElement.clientWidth,
      h = this.c.parentElement.clientHeight,
      k = Math.min(r, (this.phone ? 1920 : 3840) / w);
    this.w = w;
    this.h = h;
    this.k = k;
    for (const c of [this.c, this.layer]) {
      c.width = Math.round(w * k);
      c.height = Math.round(h * k);
    }
    this.tall = w / h < 1;
    this.g.imageSmoothingQuality = this.lg.imageSmoothingQuality = 'high';
    this.goal = null;
    if (this.name) this.now.view = this.view(this.name);
    this.draw();
  }
  view(name) {
    const { w, h, tall } = this,
      cover = Math.max(w / W, h / H);
    if (name === 'tower') {
      const b = [0.19, 0.1, 0.8, 0.94], // room for the floor numbers on the left
        s = Math.min(cover, w / ((b[2] - b[0]) * W), h / ((b[3] - b[1]) * H));
      return this.place(s, b, 0, 0, tall ? 0.46 : 0.5);
    }
    if (name === 'plan') {
      const side = w >= 1024 ? 392 : 0,
        foot = w >= 1024 ? 0 : h * 0.46,
        top = w >= 1024 ? 0 : 8,
        whole = w - side >= 880,
        p = whole ? this.floor : this.suites,
        m = whole ? 0.042 : 0.02,
        b = [p[0] - m, p[1] - 2 * m, p[2] + m, p[3] + m],
        fit = Math.min((w - side) / ((b[2] - b[0]) * W), (h - foot - top) / ((b[3] - b[1]) * H));
      return this.place(Math.min(fit, Math.max(cover, fit * 0.94)), b, side, foot, 0.5, top);
    }
    const spare = Math.max(0, W * cover - w);
    return { s: cover, x: -spare / 2, y: (h - H * cover) / 2 };
  }
  place(s, b, side, foot, vy, top = 0) {
    const { w, h } = this,
      cx = ((b[0] + b[2]) / 2) * W * s,
      cy = ((b[1] + b[3]) / 2) * H * s;
    let x = (w - side) / 2 - cx,
      y = top + (h - foot - top) * vy - cy;
    if (W * s >= w) x = clamp(x, w - W * s, 0);
    if (H * s >= h) y = clamp(y, h - H * s, 0);
    return { s, x, y };
  }
  xy([u, v], a = this.now.view) {
    return [a.x + u * W * a.s, a.y + v * H * a.s];
  }

  // ---- zoom. k = 1 is the normal framing. Zooming out needs a wider picture (or the plan's plain navy) to show; zooming in
  // brings in sharper pieces. Views the takes start from are always k = 1, so unzoom() comes before every move.
  get k1() {
    return this.name && this.now.view ? this.now.view.s / this.view(this.name).s : 1;
  }
  reach() {
    return this.name === 'plan' ? 9 : this.maps?.zoom?.[this.name]?.wide || 1;
  }
  range() {
    const b = this.view(this.name).s,
      r = this.reach(),
      out =
        this.name === 'plan'
          ? this.w >= 1024
            ? 0.45
            : 0.7
          : this.name === 'tower' && this.tall
            ? 0.6
            : Math.min(1, Math.max(this.w / (r * W), this.h / (r * H)) / b);
    return [out, this.name === 'tower' || this.name === 'plan' ? 6 : 4];
  }
  hold(v) {
    // never drag past the edge of what there is to see
    const b = this.view(this.name),
      r = this.reach(),
      axis = (at, size, room, from) => {
        const S = size * v.s;
        if (this.name === 'plan') {
          const p = this.floor,
            [lo, hi] = size === W ? [p[0], p[2]] : [p[1], p[3]],
            c = from + (size * b.s * (lo + hi)) / 2;
          return clamp(at, c - hi * S, c - lo * S);
        }
        return r * S >= room ? clamp(at, room - ((1 + r) / 2) * S, ((r - 1) / 2) * S) : from + (size * b.s) / 2 - S / 2;
      };
    return { s: v.s, x: axis(v.x, W, this.w, b.x), y: axis(v.y, H, this.h, b.y) };
  }
  zoomAt(f, px = this.w / 2, py = this.h / 2, pinching = false) {
    const g = this.goal || this.now.view,
      b = this.view(this.name).s,
      [lo, hi] = this.range();
    let k = clamp((g.s * f) / b, lo, hi);
    if (Math.abs(k - 1) < 0.02) k = 1;
    // one gesture holds on to one point of the picture, even when the edges stop it from following for a moment.
    // A pinch lasts until a finger lifts; turns of a wheel belong together while they come quickly at one place
    const now = performance.now(),
      a = this.grip;
    if (!a || (!pinching && (now - a.at > 260 || Math.hypot(px - a.px, py - a.py) > 40)))
      this.grip = { u: (px - g.x) / g.s, v: (py - g.y) / g.s };
    Object.assign(this.grip, { at: now, px, py });
    this.goal = this.hold({ s: k * b, x: px - this.grip.u * k * b, y: py - this.grip.v * k * b });
    this.chase();
  }
  panBy(dx, dy) {
    const g = this.goal || this.now.view;
    this.goal = this.hold({ s: g.s, x: g.x + dx, y: g.y + dy });
    this.chase(28);
  }
  chase(speed = 13) {
    this.speed = speed;
    if (this.chasing) return;
    this.chasing = true;
    let t0 = performance.now();
    const f = (t) => {
      const g = this.goal,
        v = this.now.view;
      if (!g) {
        this.chasing = false;
        return;
      }
      const q = this.still ? 1 : 1 - Math.exp((-Math.min(50, t - t0) / 1000) * this.speed),
        near = Math.abs(g.s - v.s) * this.w * 4 + Math.abs(g.x - v.x) + Math.abs(g.y - v.y) < 0.4;
      t0 = t;
      this.now.view = near ? { ...g } : { s: mix(v.s, g.s, q), x: mix(v.x, g.x, q), y: mix(v.y, g.y, q) };
      this.draw();
      this.onZoom?.();
      if (near) this.chasing = false;
      else requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
  reset() {
    if (this.name) {
      this.goal = this.view(this.name);
      this.chase();
    }
  }
  async unzoom() {
    const a = this.now.view,
      b = this.view(this.name);
    this.goal = this.grip = null;
    if (Math.abs(a.s / b.s - 1) + (Math.abs(a.x - b.x) + Math.abs(a.y - b.y)) / this.w > 0.004)
      await this.run(this.still ? 1 : 260, (x) => {
        const t = soft(x);
        this.now.view = { s: mix(a.s, b.s, t), x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
        this.onZoom?.();
      });
    this.now.view = b;
    this.draw();
    this.onZoom?.();
  }
  // extra pictures for the still on show: fetched the first time a zoom needs them, dropped when you move on
  extra(n) {
    const i = this.ok[n];
    if (!i && !this.wait?.has(n)) {
      (this.wait ??= new Set()).add(n);
      this.image(n).then(
        (p) => {
          p.born = performance.now();
          this.wait.delete(n);
          this.run(260, () => {});
        },
        () => this.wait.delete(n),
      );
    }
    return i?.born ? i : null;
  }
  tidy() {
    for (const k of Object.keys(this.img))
      if (/_hd\d$|_3840$|_wide$/.test(k) && !k.startsWith(this.name)) delete this.img[k];
    for (const k of Object.keys(this.ok))
      if (/_hd\d$|_3840$|_wide$/.test(k) && !k.startsWith(this.name)) delete this.ok[k];
  }

  // ---- drawing. When a picture does not reach the edges (tall phones), its sky colour carries on upwards and its ground
  // colour fades down into navy
  tone(src) {
    this.mg.drawImage(src, 0, 0, 256, 144);
    return [0, 134].map((y) => {
      const d = this.mg.getImageData(0, y, 256, 10).data,
        s = [0, 0, 0];
      for (let i = 0; i < d.length; i++) if (i % 4 < 3) s[i % 4] += d[i];
      return s.map((v) => (v * 4) / d.length);
    });
  }
  // how dark and how light the picture gets behind a number at [u, v] of the frame, 0 to 1
  light([u, v]) {
    const i = this.ok[this.name];
    if (!i) return [0, 0];
    const [a, b] = [0.006, 0.011];
    this.mg.drawImage(i, (u - a) * i.width, (v - b) * i.height, 2 * a * i.width, 2 * b * i.height, 0, 0, 8, 8);
    const d = this.mg.getImageData(0, 0, 8, 8).data,
      all = Array.from(
        { length: 64 },
        (_, q) => (0.2126 * d[q * 4] + 0.7152 * d[q * 4 + 1] + 0.0722 * d[q * 4 + 2]) / 255,
      );
    all.sort((x, y) => x - y);
    return [all[6], all[57]];
  }
  paint(src, a, alpha = 1, name = null) {
    if (!src || !a) return;
    const { g, k, w, h } = this,
      X = a.x * k,
      Y = a.y * k,
      SW = W * a.s * k,
      SH = H * a.s * k,
      gapY = Y > 1 || Y + SH < h * k - 1,
      gapX = X > 1 || X + SW < w * k - 1;
    g.globalAlpha = alpha;
    if (!gapX && !gapY) {
      g.drawImage(src, X, Y, SW, SH);
      g.globalAlpha = 1;
      if (name) this.sharpen(name, a);
      return;
    }
    const l = this.lg,
      cw = w * k,
      ch = h * k;
    l.globalCompositeOperation = 'source-over';
    // behind the still: plain navy for the plan; otherwise the wider view once you zoom or drag, melting into sky and ground colours
    const z = name && this.maps.zoom?.[name],
      b = name && this.view(name),
      moved = z?.wide ? clamp(Math.abs(a.s / b.s - 1) / 0.08 + Math.hypot(a.x - b.x, a.y - b.y) / 160, 0, 1) : 0,
      wide = moved > 0 ? this.extra(name + '_wide') : null;
    const melt = (x, y, sw, sh, tall, broad) => {
      for (const [on, x1, y1, len] of [
        [tall, 0, sh, sh],
        [broad, sw, 0, sw],
      ]) {
        if (!on) continue;
        const f = Math.min(90 * k, len * 0.16) / len,
          m = l.createLinearGradient(x, y, x + x1, y + y1);
        m.addColorStop(0, 'rgba(0,0,0,0)');
        m.addColorStop(f, '#000');
        m.addColorStop(1 - f, '#000');
        m.addColorStop(1, 'rgba(0,0,0,0)');
        l.globalCompositeOperation = 'destination-in';
        l.fillStyle = m;
        l.fillRect(0, 0, cw, ch);
      }
      l.globalCompositeOperation = 'source-over';
    };
    if (gapY && name !== 'plan') {
      const o = wide ? (z.wide - 1) / 2 : 0,
        one = this.tone(src),
        two = wide ? this.tone(wide) : one,
        col = (i) => `rgb(${one[i].map((v, c) => Math.round(mix(v, two[i][c], moved))).join()})`,
        top = Y - SH * o * moved,
        end = Y + SH + SH * o * moved,
        m = g.createLinearGradient(0, 0, 0, ch),
        e = clamp(end / ch, 0.02, 0.98);
      m.addColorStop(0, col(0));
      m.addColorStop(clamp((top + SH * 0.3) / ch, 0, e), col(0));
      m.addColorStop(e, col(1));
      // on the way to the plan, or from it, the ground ends in the plan's own navy
      const deep = [6, 14, 34].map((v, i) =>
        Math.round(mix(v, parseInt(this.navy.slice(1 + 2 * i, 3 + 2 * i), 16), this.now.flat || 0)),
      );
      m.addColorStop(1, `rgb(${deep.join()})`);
      g.fillStyle = m;
      g.fillRect(0, 0, cw, ch);
    } else {
      g.fillStyle = this.navy || '#07112a';
      g.fillRect(0, 0, cw, ch);
    }
    if (wide) {
      const o = (z.wide - 1) / 2,
        x = X - SW * o,
        y = Y - SH * o,
        sw = SW * z.wide,
        sh = SH * z.wide;
      l.clearRect(0, 0, cw, ch);
      l.drawImage(wide, x, y, sw, sh);
      melt(x, y, sw, sh, y > 1 || y + sh < ch - 1, x > 1 || x + sw < cw - 1);
      g.globalAlpha = moved * alpha;
      g.drawImage(this.layer, 0, 0);
      g.globalAlpha = alpha;
    }
    l.clearRect(0, 0, cw, ch);
    l.drawImage(src, X, Y, SW, SH);
    melt(X, Y, SW, SH, gapY, gapX && name !== 'plan');
    g.drawImage(this.layer, 0, 0);
    l.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  sharpen(name, a) {
    // once the still would be stretched, lay the sharper pieces over it
    const { g, k } = this,
      up = (a.s * k * W) / this.size;
    if (up < 1.08) return;
    const n = this.phone ? 1 : this.maps.zoom?.[name]?.hd ? 2 : 0,
      w = (W * a.s * k) / n,
      h = (H * a.s * k) / n;
    for (let i = 0; i < n * n; i++) {
      const x = a.x * k + (i % n) * w,
        y = a.y * k + Math.floor(i / n) * h;
      if (x > this.c.width || y > this.c.height || x + w < 0 || y + h < 0) continue;
      const p = this.extra(this.phone ? `${name}_3840` : `${name}_hd${i}`);
      if (p) {
        g.globalAlpha = soft(clamp((performance.now() - p.born) / 240, 0, 1));
        g.drawImage(p, Math.floor(x), Math.floor(y), Math.ceil(w) + 1, Math.ceil(h) + 1);
        g.globalAlpha = 1;
      }
    }
  }
  draw() {
    const n = this.now;
    this.paint(n.src, n.view, 1, !n.over && n.src && n.src === this.ok[this.name] ? this.name : null);
    if (n.over) this.paint(n.over, n.overView, n.mix);
  }
  run(ms, fn) {
    return new Promise((ok) => {
      const t0 = performance.now(),
        id = {};
      this.anims.add(id);
      const f = (t) => {
        if (!this.anims.has(id)) return ok(false);
        const x = clamp((t - t0) / ms, 0, 1);
        fn(x);
        this.draw();
        x < 1 ? requestAnimationFrame(f) : (this.anims.delete(id), ok(true));
      };
      requestAnimationFrame(f);
    });
  }
  stop() {
    this.anims.clear();
    this.skip?.();
  }

  async show(name) {
    const i = await this.image(name);
    this.name = name;
    this.goal = null;
    this.now = { src: i, view: this.view(name) };
    this.draw();
  }

  // play a take from one framing to another and end exactly on the still it was locked to
  async play(take, rate, from, to, started) {
    const next = this.image(to);
    let v;
    try {
      v = this.still
        ? null
        : this.best[take] ||
          (await Promise.race([
            this.video(take),
            new Promise((_, no) => setTimeout(() => no(new Error('slow')), take === 'intro' ? 7000 : 9000)),
          ]));
    } catch {
      v = null;
    }
    const key = v && [...this.films.keys()].find((k) => this.films.get(k) === v);
    if (key) this.keep(key, v); // just used, so it stays
    started?.();
    const img = await next,
      a = from ? this.view(from) : this.view(to);
    if (!v) return this.fade(to);
    v.pause();
    v.currentTime = 0;
    v.playbackRate = rate;
    v.defaultPlaybackRate = rate;
    const held = from ? this.now.src : null;
    let began = 0;
    await new Promise((ok) => {
      let live = true;
      const end = () => {
        if (!live) return;
        live = false;
        this.skip = null;
        v.pause();
        ok();
      };
      this.skip = end;
      v.onended = end;
      const frame = () => {
        if (!live) return;
        if (v.readyState >= 2 && !v.seeking && v.currentTime > 0) {
          const t = soft(clamp(v.currentTime / v.duration, 0, 1)),
            aa = from ? this.view(from) : a,
            bb = this.view(to);
          this.name = to;
          began ||= performance.now();
          const x = held ? clamp((performance.now() - began) / 120, 0, 1) : 1,
            flat = to === 'plan' ? t : from === 'plan' ? 1 - t : 0,
            now = { src: v, flat, view: { s: mix(aa.s, bb.s, t), x: mix(aa.x, bb.x, t), y: mix(aa.y, bb.y, t) } };
          this.now = x < 1 ? { src: held, flat, view: now.view, over: v, overView: now.view, mix: x } : now;
          this.draw();
        }
        requestAnimationFrame(frame);
      };
      v.play().then(() => requestAnimationFrame(frame), end);
      setTimeout(end, ((v.duration || 6) / rate) * 1000 + 2500);
    });
    this.goal = null;
    this.name = to;
    this.tidy();
    // melt the last frame into the still: any small difference in colour disappears
    this.name = to;
    if (v.currentTime > 0) {
      this.now = { src: v, flat: +(to === 'plan'), view: this.view(to), over: img, overView: this.view(to), mix: 0 };
      await this.run(160, (x) => (this.now.mix = x));
    }
    this.now = { src: img, view: this.view(to) };
    this.draw();
  }
  async fade(to, ms = 480) {
    const i = await this.image(to),
      n = this.now,
      old = this.name;
    this.goal = null;
    const b = this.view(to);
    this.name = to;
    this.tidy();
    if (!n.src || this.still) {
      this.now = { src: i, view: b };
      return this.draw();
    }
    this.now = { src: n.src, view: old ? n.view : b, over: i, overView: b, mix: 0 };
    await this.run(ms, (x) => (this.now.mix = soft(x)));
    this.now = { src: i, view: b };
    this.draw();
  }

  // lean into a point on the plan, then melt into the room; and the same thing backwards
  zoomed(a, [u, v], k) {
    const px = a.x + u * W * a.s,
      py = a.y + v * H * a.s,
      cx = mix(px, this.w / 2, soft(clamp((k - 1) / 1.6, 0, 1))),
      cy = mix(py, this.h / 2, soft(clamp((k - 1) / 1.6, 0, 1)));
    return { s: a.s * k, x: cx - u * W * a.s * k, y: cy - v * H * a.s * k };
  }
  grown(a, k) {
    return { s: a.s * k, x: this.w / 2 - (this.w / 2 - a.x) * k, y: this.h / 2 - (this.h / 2 - a.y) * k };
  }
  async push(to, at, back = false) {
    this.goal = null;
    const plan = await this.image('plan'),
      room = await this.image(to),
      a = this.view('plan'),
      b = this.view(to);
    if (this.still) return this.fade(back ? 'plan' : to);
    await this.run(back ? 850 : 1050, (x) => {
      const t = back ? 1 - x : x,
        m = soft(clamp((t - 0.42) / 0.58, 0, 1));
      this.now = {
        src: plan,
        view: this.zoomed(a, at, 1 + ease(t) * 2.1),
        over: room,
        overView: this.grown(b, 1 + 0.14 * (1 - soft(t))),
        mix: m,
      };
    });
    this.name = back ? 'plan' : to;
    this.tidy();
    this.now = back ? { src: plan, view: a } : { src: room, view: b };
    this.draw();
  }
}
