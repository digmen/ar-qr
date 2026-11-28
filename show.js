// Салют с «батареи» на листе. Цикл ~25 с:
// фитиль догорает → заряды вылетают из трубок со вспышкой, хлопком и дымом, тянут золотой шлейф →
// разрывы разных видов (треск, смена цвета, разлёт на второй разрыв, ива, кольцо, мерцание) →
// финал: фонтан из батареи + частый залп + три золотые «короны». Потом дым рассеивается и всё сначала.
// Лист — плоскость XY (ширина метки = 1), «вверх от бумаги» = +Z.
(() => {
  const PALETTE = [[1, .2, .14], [.3, 1, .4], [.35, .55, 1], [.8, .4, 1], [1, .5, .78], [.4, .95, 1], [1, .58, .18], [1, .85, .35]];
  const GOLD = [1, .72, .32], WHITE = [1, 1, .95];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const sph = () => { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, q = Math.sqrt(1 - u * u); return [q * Math.cos(a), q * Math.sin(a), u]; };

  const BOX = { w: 0.2, h: 0.11 };     // батарея ~3,5 × 3,5 × 2 см на напечатанной метке
  const G = 0.6;                       // «гравитация» для зарядов
  const TUBES = [];
  for (let j = 1; j >= -1; j--) for (let i = -1; i <= 1; i++) TUBES.push([i * 0.056, j * 0.056]);

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const star5 = (x, cx, cy, r) => {
    x.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    x.closePath(); x.fill();
  };
  const sideTex = () => canvasTex(512, 256, x => {
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#d01a22'); g.addColorStop(1, '#7c0b12');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#f2c14e'; x.fillRect(0, 12, 512, 10); x.fillRect(0, 234, 512, 10);
    x.fillStyle = 'rgba(255,214,90,0.75)';
    for (let k = 0; k < 16; k++) star5(x, Math.random() * 512, 40 + Math.random() * 180, 6 + Math.random() * 9);
    x.font = 'bold 86px -apple-system, Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 10; x.strokeStyle = '#4d0307'; x.strokeText('САЛЮТ', 256, 134);
    x.fillStyle = '#ffd95e'; x.fillText('САЛЮТ', 256, 134);
  });
  const topTex = () => canvasTex(256, 256, x => {
    x.fillStyle = '#3b2a1e'; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = '#e8b748'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 248);
    for (const [tx, ty] of TUBES) {
      const cx = 128 + tx / BOX.w * 256, cy = 128 - ty / BOX.w * 256;
      x.fillStyle = '#8f6c4b'; x.beginPath(); x.arc(cx, cy, 25, 0, Math.PI * 2); x.fill();
      const g = x.createRadialGradient(cx, cy, 2, cx, cy, 21); g.addColorStop(0, '#000'); g.addColorStop(1, '#2b1a10');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 21, 0, Math.PI * 2); x.fill();
    }
  });

  AFRAME.registerComponent('fireworks-show', {
    init() {
      const root = this.el.object3D;

      // батарея: коробка с трубками (строим «вверх по Y» и кладём на лист)
      const side = new THREE.MeshLambertMaterial({ map: sideTex() });
      const top = new THREE.MeshLambertMaterial({ map: topTex() });
      const bottom = new THREE.MeshLambertMaterial({ color: 0x2a1a10 });
      this.box = new THREE.Mesh(new THREE.BoxGeometry(BOX.w, BOX.h, BOX.w), [side, side, top, bottom, side, side]);
      this.box.rotation.x = Math.PI / 2;
      this.box.position.z = BOX.h / 2;
      root.add(this.box);

      // фитиль: зелёный шнур из передней стенки
      this.fuseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.05, -BOX.w / 2 + 0.006, 0.03), new THREE.Vector3(0.07, -0.13, 0.016),
        new THREE.Vector3(0.1, -0.165, 0.007), new THREE.Vector3(0.15, -0.185, 0.007)]);
      this.fuseSeg = 24;
      this.fuse = new THREE.Mesh(new THREE.TubeGeometry(this.fuseCurve, this.fuseSeg, 0.006, 6),
        new THREE.MeshLambertMaterial({ color: 0x45b052, emissive: 0x1d5a25 }));
      root.add(this.fuse);

      // тени: от батареи всегда, и «бегущая» от вспышек
      this.shadow = FX.spot('shadow'); this.shadow.scale.set(0.44, 0.44, 1); this.shadow.position.set(-0.014, 0.024, 0.0014);
      this.shadow.material.opacity = 0.7;
      this.flashShadow = FX.spot('shadow'); this.flashShadow.scale.set(0.34, 0.34, 1);
      root.add(this.shadow, this.flashShadow);

      // свет: общий (приглушается «вечером»), основной сверху, и вспышки салюта
      this.amb = new THREE.AmbientLight(0xffffff, 0.6);
      this.dir = new THREE.DirectionalLight(0xffffff, 0.9);
      this.dir.position.set(0.3, -0.8, 1.2); root.add(this.dir.target);
      this.pl = new THREE.PointLight(0xffffff, 0, 1.6, 1);
      root.add(this.amb, this.dir, this.pl);

      // отсветы на бумаге под разрывами
      this.glows = [];
      for (let i = 0; i < 6; i++) { const g = FX.spot('light'); root.add(g); this.glows.push({ m: g, t: 0, k: 1 }); }
      this.gi = 0;

      // частицы: искры (светятся) и дым
      this.S = this.pool(FX.points(6000, 'spark'));
      this.M = this.pool(FX.points(450, 'smoke'));
      root.add(this.S.P.pts, this.M.P.pts);

      this.shells = [];
      this.timers = [];
      this.tubeWisp = TUBES.map(() => ({ until: 0, next: 0 }));
      this.fuseState = null;
      this.fountain = null;
      this.flash = 0; this.flashCol = GOLD;
      this.clock = 0;
      this.cycleStart = 1.2;          // даём «вечеру» наступить
      this.timeline = this.makeCycle(); this.ti = 0;
      this.crackles = 0;
    },

    pool(P) {
      const N = P.N;
      return {
        P, N, cur: 0,
        vel: new Float32Array(N * 3), c1: new Float32Array(N * 3), c2: new Float32Array(N * 3),
        life: new Float32Array(N), max: new Float32Array(N), size: new Float32Array(N), size2: new Float32Array(N),
        drag: new Float32Array(N), grav: new Float32Array(N), trail: new Float32Array(N), change: new Float32Array(N),
        a0: new Float32Array(N), flags: new Uint8Array(N),      // 1 мерцание, 2 треск в конце, 4 разлёт на 4 (крестовина)
      };
    },
    alloc(Q) {
      for (let k = 0; k < 64; k++) { const i = Q.cur; Q.cur = (Q.cur + 1) % Q.N; if (Q.life[i] <= 0) return i; }
      const i = Q.cur; Q.cur = (Q.cur + 1) % Q.N; return i;
    },

    // одна искра
    star(x, y, z, vx, vy, vz, c, life, size, o = {}) {
      const Q = this.S, i = this.alloc(Q), p = Q.P.a.position, c2 = o.c2 || c;
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
      Q.vel[i * 3] = vx; Q.vel[i * 3 + 1] = vy; Q.vel[i * 3 + 2] = vz;
      for (let k = 0; k < 3; k++) { Q.c1[i * 3 + k] = c[k]; Q.c2[i * 3 + k] = c2[k]; }
      Q.life[i] = Q.max[i] = life; Q.size[i] = size;
      Q.drag[i] = o.drag ?? 1.4; Q.grav[i] = o.grav ?? 0.32; Q.trail[i] = o.trail || 0;
      Q.change[i] = o.change || 0;
      Q.flags[i] = (o.twinkle ? 1 : 0) | (o.crackle ? 2 : 0) | (o.split ? 4 : 0);
    },
    // клуб дыма
    smoke(x, y, z, vx, vy, vz, life, s0, s1, a0, gray = 0.82) {
      const Q = this.M, i = this.alloc(Q), p = Q.P.a.position;
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
      Q.vel[i * 3] = vx; Q.vel[i * 3 + 1] = vy; Q.vel[i * 3 + 2] = vz;
      Q.life[i] = Q.max[i] = life; Q.size[i] = s0; Q.size2[i] = s1; Q.a0[i] = a0; Q.c1[i * 3] = gray;
    },
    later(d, fn) { this.timers.push({ t: this.clock + d, fn }); },

    // вспышка света: подсветка батареи, видео и пятно на бумаге
    light(c, x, y, z, k, paper = true) {
      if (k >= this.flash * 0.8) { this.flash = Math.max(this.flash, k); this.flashCol = c; this.pl.position.set(x, y, z); this.flashXY = [x, y, z]; }
      if (!paper) return;
      const g = this.glows[this.gi]; this.gi = (this.gi + 1) % this.glows.length;
      const s = 0.4 + z * 1.0;
      g.m.position.set(x, y, 0.0016); g.m.scale.set(s, s, 1);
      g.m.material.color.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
      g.t = 1; g.k = Math.min(1, k);
    },

    // ---------- сценарий ----------
    makeCycle() {
      const C = () => pick(PALETTE), L = [];
      const shell = (t, tube, type, o = {}) => L.push([t, () => this.launch(tube, type, o)]);
      L.push([0, () => this.lightFuse(2.4)]);
      shell(2.5, 4, 'peony', { c1: C(), crackle: true, h: 0.46, whistle: true });
      shell(3.9, 0, 'willow', { h: 0.5 });
      shell(5.2, 8, 'ring', { c1: C(), c2: GOLD, h: 0.44 });
      shell(6.5, 2, 'crossette', { c1: C(), h: 0.42 });
      shell(7.8, 6, 'chrys', { c1: C(), c2: C(), h: 0.48 });
      shell(8.1, 1, 'peony', { c1: C(), c2: C(), two: true, h: 0.4 });
      shell(9.6, 3, 'multi', { c1: C(), h: 0.44, whistle: true });
      shell(11.4, 5, 'glitter', { h: 0.52 });
      shell(12.9, 7, 'peony', { c1: C(), crackle: true, big: true, h: 0.52 });
      L.push([14.6, () => this.startFountain(4.2)]);
      const types = ['peony', 'chrys', 'ring', 'peony', 'crossette', 'peony', 'chrys'];
      [15.2, 15.6, 15.9, 16.2, 16.5, 16.8, 17.1].forEach((t, k) =>
        shell(t, [0, 8, 2, 6, 4, 1, 7][k], types[k], { c1: C(), c2: C(), h: rnd(0.36, 0.5), two: k % 2 === 0 }));
      shell(17.9, 0, 'brocade', { h: 0.5, big: true });
      shell(17.9, 8, 'brocade', { h: 0.5, big: true });
      shell(18.2, 4, 'brocade', { h: 0.58, big: true, whistle: true });
      L.push([26.0, () => this.newCycle()]);
      return L.sort((a, b) => a[0] - b[0]);
    },
    newCycle() {
      this.cycleStart = this.clock;
      this.timeline = this.makeCycle(); this.ti = 0;
      this.fuse.geometry.setDrawRange(0, Infinity);
    },

    lightFuse(dur) { this.fuseState = { t0: this.clock, dur, acc: 0 }; SFX.hiss(dur, 0.035); },
    startFountain(dur) { this.fountain = { until: this.clock + dur, acc: 0 }; SFX.hiss(dur, 0.07); },

    launch(ti, type, o) {
      const [tx, ty] = TUBES[ti], z0 = BOX.h + 0.004;
      const h = o.h || 0.7, vz = Math.sqrt(2 * G * (h - z0));
      this.shells.push({ x: tx, y: ty, z: z0, vx: tx * 1.1 + rnd(-0.02, 0.02), vy: ty * 1.1 + rnd(-0.02, 0.02), vz, type, o, acc: 0 });
      // вспышка из трубки, искры, дым, хлопок
      this.star(tx, ty, z0, 0, 0, 0, WHITE, 0.06, 0.05, { grav: 0, drag: 0 });
      for (let k = 0; k < 10; k++) this.star(tx, ty, z0, rnd(-0.08, 0.08), rnd(-0.08, 0.08), rnd(0.25, 0.5), GOLD, rnd(0.25, 0.45), 0.01, { grav: 0.6 });
      for (let k = 0; k < 4; k++) this.smoke(tx, ty, z0, rnd(-0.02, 0.02), rnd(-0.02, 0.02), rnd(0.04, 0.08), rnd(2, 3), 0.02, 0.09, 0.2);
      this.light(GOLD, tx, ty, z0 + 0.02, 0.3, false);
      this.tubeWisp[ti].until = this.clock + 3;
      SFX.thump(o.big ? 1 : 0.8);
      if (o.whistle) SFX.whistle(vz / G);
    },

    burst(s) {
      const { x, y, z, o } = s, c1 = o.c1 || pick(PALETTE), c2 = o.c2 || pick(PALETTE);
      const big = o.big ? 1.15 : 1;
      for (let k = 0; k < 4; k++) this.star(x, y, z, 0, 0, 0, WHITE, rnd(0.08, 0.14), 0.12 * big, { grav: 0, drag: 0 });
      for (let k = 0; k < 6; k++) this.smoke(x + rnd(-0.03, 0.03), y + rnd(-0.03, 0.03), z + rnd(-0.03, 0.03),
        rnd(-0.02, 0.02), rnd(-0.02, 0.02), rnd(-0.01, 0.02), rnd(2.5, 4), 0.04, 0.14 * big, 0.08);
      SFX.boom(o.big ? 1 : 0.75);
      const sp = rnd(0.26, 0.3) * big;
      switch (s.type) {
        case 'willow':
          this.light(GOLD, x, y, z, 0.9);
          for (let k = 0; k < 85; k++) { const d = sph(), v = sp * rnd(0.9, 1.1);
            this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, GOLD, rnd(2.6, 3.2), 0.018, { drag: 1.6, grav: 0.12, trail: 0.7, twinkle: Math.random() < 0.3 }); }
          break;
        case 'brocade':
          this.light(GOLD, x, y, z, 1);
          for (let k = 0; k < 140; k++) { const d = sph(), v = sp * 1.05 * rnd(0.9, 1.1);
            this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, GOLD, rnd(2.6, 3.2), 0.018, { drag: 1.5, grav: 0.15, trail: 0.6, crackle: Math.random() < 0.5 }); }
          break;
        case 'ring': {
          this.light(c1, x, y, z, 0.9);
          const ax = new THREE.Vector3(rnd(-0.4, 0.4), 1, rnd(-0.4, 0.4)).normalize();
          const u1 = new THREE.Vector3().crossVectors(ax, new THREE.Vector3(0, 0, 1)).normalize(), u2 = new THREE.Vector3().crossVectors(ax, u1);
          for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2 + rnd(-0.05, 0.05), c = Math.cos(a), sn = Math.sin(a);
            const v = sp * rnd(0.92, 1.08), w = rnd(-0.06, 0.06) * sp;
            this.star(x, y, z, (u1.x * c + u2.x * sn) * v + ax.x * w, (u1.y * c + u2.y * sn) * v + ax.y * w, (u1.z * c + u2.z * sn) * v + ax.z * w,
              c1, rnd(1.2, 1.6), 0.026, { trail: 0.15, twinkle: Math.random() < 0.2 }); }
          for (let k = 0; k < 30; k++) { const d = sph(), v = 0.09;
            this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, c2, rnd(1.0, 1.2), 0.022); }
          break;
        }
        case 'chrys':
          this.light(c1, x, y, z, 0.9);
          for (let k = 0; k < 100; k++) { const d = sph(), v = sp * rnd(0.9, 1.1), L = rnd(1.5, 1.9);
            this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, c1, L, 0.024, { c2, change: L * 0.5, trail: 0.35 }); }
          break;
        case 'crossette':
          this.light(c1, x, y, z, 0.8);
          for (let k = 0; k < 14; k++) { const d = sph(), v = sp * 0.85;
            this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, c1, rnd(0.55, 0.7), 0.028, { split: true, trail: 0.3 }); }
          break;
        case 'multi':
          this.light(c1, x, y, z, 0.8);
          for (let k = 0; k < 50; k++) { const d = sph(), v = sp * 0.7;
            this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, c1, rnd(0.9, 1.1), 0.024); }
          for (let k = 0; k < 3; k++) {
            const a = k / 3 * Math.PI * 2 + rnd(0, 1), r = 0.13;
            this.later(0.4 + k * 0.17, () => this.mini(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, z + rnd(-0.05, 0.1), pick(PALETTE)));
          }
          break;
        case 'glitter':
          this.light(WHITE, x, y, z, 0.8);
          for (let k = 0; k < 75; k++) { const d = sph(), v = sp * 0.7 * rnd(0.8, 1.1);
            this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, k % 2 ? GOLD : WHITE, rnd(2.6, 3.2), 0.022, { drag: 2.2, grav: 0.06, twinkle: true }); }
          break;
        default: { // пион: шар звёзд, бывает двухцветный и с треском в конце
          this.light(c1, x, y, z, big);
          const n = o.big ? 140 : 105;
          for (let k = 0; k < n; k++) { const d = sph(), v = sp * rnd(0.9, 1.1);
            this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, o.two && k % 2 ? c2 : c1, rnd(1.2, 1.6), 0.026, { crackle: o.crackle && Math.random() < 0.7 }); }
        }
      }
    },
    mini(x, y, z, c) {
      for (let k = 0; k < 3; k++) this.star(x, y, z, 0, 0, 0, WHITE, 0.08, 0.06, { grav: 0, drag: 0 });
      for (let k = 0; k < 45; k++) { const d = sph(), v = 0.15 * rnd(0.85, 1.1);
        this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, c, rnd(0.8, 1.0), 0.02); }
      this.light(c, x, y, z, 0.55);
      SFX.boom(0.4);
    },
    // конец жизни звезды: треск или разлёт на четыре
    end(i, x, y, z) {
      const Q = this.S, f = Q.flags[i];
      if (f & 2) {
        for (let k = 0; k < 3; k++) this.star(x + rnd(-0.01, 0.01), y + rnd(-0.01, 0.01), z + rnd(-0.01, 0.01), 0, 0, 0, WHITE, rnd(0.04, 0.09), 0.035, { grav: 0, drag: 0 });
        this.crackles++;
      }
      if (f & 4) {
        const c = [Q.c1[i * 3], Q.c1[i * 3 + 1], Q.c1[i * 3 + 2]];
        for (let k = 0; k < 4; k++) { const d = sph(), v = 0.12;
          this.star(x, y, z, d[0] * v, d[1] * v, d[2] * v, c, rnd(0.7, 0.9), 0.02, { trail: 0.25, crackle: Math.random() < 0.3 }); }
        this.crackles++;
      }
    },

    tick(t, dtMs) {
      const dt = Math.min(dtMs, 50) / 1000;
      const visible = this.el.parentNode.object3D.visible;
      const Lt = window.LIGHT;
      Lt.dim += ((visible ? 0.38 : 1) - Lt.dim) * Math.min(1, dt * 1.5);
      this.flash *= Math.exp(-dt * 3.5);
      Lt.flash = visible ? this.flash : 0; Lt.color = this.flashCol;
      if (!visible) return;
      FX.updateScale(this.el, this.S.P.m, this.M.P.m);
      this.clock += dt;

      // сценарий и отложенные события
      while (this.ti < this.timeline.length && this.timeline[this.ti][0] <= this.clock - this.cycleStart) this.timeline[this.ti++][1]();
      if (this.timers.length) this.timers = this.timers.filter(tm => (tm.t <= this.clock ? (tm.fn(), false) : true));

      // фитиль: искрящий огонёк бежит к батарее, шнур сгорает
      const F = this.fuseState;
      if (F) {
        const p = (this.clock - F.t0) / F.dur;
        if (p >= 1) { this.fuseState = null; this.fuse.geometry.setDrawRange(0, 0); }
        else {
          const pt = this.fuseCurve.getPoint(1 - p);
          for (let k = 0; k < 4; k++) { const d = sph(), v = rnd(0.1, 0.22);
            this.star(pt.x, pt.y, pt.z, d[0] * v, d[1] * v, Math.abs(d[2]) * v, Math.random() < 0.5 ? GOLD : WHITE, rnd(0.2, 0.4), 0.012, { grav: 0.5 }); }
          this.star(pt.x, pt.y, pt.z, 0, 0, 0, WHITE, 0.05, 0.045, { grav: 0, drag: 0 });
          this.light(GOLD, pt.x, pt.y, pt.z + 0.02, rnd(0.12, 0.18), false);
          if ((F.acc += dt) > 0.12) { F.acc = 0; this.smoke(pt.x, pt.y, pt.z, 0, 0, 0.03, rnd(1.2, 1.8), 0.008, 0.035, 0.14); }
          this.fuse.geometry.setDrawRange(0, Math.floor((1 - p) * this.fuseSeg) * 6 * 6);
        }
      }

      // фонтан из батареи в финале
      const FT = this.fountain;
      if (FT) {
        if (this.clock > FT.until) this.fountain = null;
        else {
          for (let k = 0; k < 5; k++) this.star(rnd(-0.01, 0.01), rnd(-0.01, 0.01), BOX.h, rnd(-0.12, 0.12), rnd(-0.12, 0.12), rnd(0.55, 0.85),
            Math.random() < 0.6 ? GOLD : WHITE, rnd(0.5, 0.9), 0.012, { grav: 0.9, drag: 0.8, twinkle: Math.random() < 0.4 });
          this.light(GOLD, 0, 0, BOX.h + 0.08, rnd(0.14, 0.2), false);
          if ((FT.acc += dt) > 0.1) { FT.acc = 0; this.smoke(rnd(-0.02, 0.02), rnd(-0.02, 0.02), BOX.h + 0.03, rnd(-0.02, 0.02), rnd(-0.02, 0.02), 0.08, rnd(2, 3), 0.03, 0.12, 0.12); }
        }
      }

      // дымок из отстрелянных трубок
      this.tubeWisp.forEach((w, i) => {
        if (this.clock < w.until && this.clock > w.next) {
          w.next = this.clock + 0.25;
          const [tx, ty] = TUBES[i];
          this.smoke(tx, ty, BOX.h + 0.006, rnd(-0.005, 0.005), rnd(-0.005, 0.005), 0.03, rnd(1.5, 2.2), 0.01, 0.04, 0.1);
        }
      });

      // летящие заряды: яркая голова, золотой искрящий шлейф, дымный след
      this.shells = this.shells.filter(s => {
        s.vz -= G * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        this.star(s.x, s.y, s.z, 0, 0, 0, [1, 0.9, 0.7], 0.05, 0.03, { grav: 0, drag: 0 });
        for (let k = 0; k < 2; k++)
          this.star(s.x + rnd(-0.004, 0.004), s.y + rnd(-0.004, 0.004), s.z, s.vx * 0.1 + rnd(-0.03, 0.03), s.vy * 0.1 + rnd(-0.03, 0.03), s.vz * 0.1 - 0.05,
            GOLD, rnd(0.4, 0.8), 0.011, { drag: 2.5, grav: 0.15, twinkle: Math.random() < 0.5 });
        if ((s.acc += dt) > 0.035) { s.acc = 0; this.smoke(s.x, s.y, s.z, 0, 0, 0.01, rnd(1.6, 2.4), 0.012, 0.05, 0.12); }
        if (s.vz > 0.04) return true;
        this.burst(s);
        return false;
      });

      // физика искр
      const Q = this.S, A = Q.P.a, N = Q.N;
      for (let i = 0; i < N; i++) {
        if (Q.life[i] <= 0) { if (A.alpha[i] !== 0) { A.alpha[i] = 0; A.psize[i] = 0; } continue; }
        Q.life[i] -= dt;
        const j = i * 3;
        if (Q.life[i] <= 0) { A.alpha[i] = 0; A.psize[i] = 0; this.end(i, A.position[j], A.position[j + 1], A.position[j + 2]); continue; }
        const d = Math.exp(-Q.drag[i] * dt);
        Q.vel[j] *= d; Q.vel[j + 1] *= d; Q.vel[j + 2] = Q.vel[j + 2] * d - Q.grav[i] * dt;
        const x = A.position[j] += Q.vel[j] * dt, y = A.position[j + 1] += Q.vel[j + 1] * dt;
        let z = A.position[j + 2] += Q.vel[j + 2] * dt;
        if (z < 0) { A.position[j + 2] = z = 0; Q.vel[j] = Q.vel[j + 1] = Q.vel[j + 2] = 0; Q.life[i] = Math.min(Q.life[i], 0.15); Q.flags[i] &= 1; }
        const f = Q.life[i] / Q.max[i];
        let al = Q.flags[i] & 6 ? 1 : Math.min(1, f / 0.4);
        if (Q.flags[i] & 1) al *= Math.random() < 0.45 ? 1 : 0.12;
        A.alpha[i] = al;
        A.psize[i] = Q.size[i] * (0.6 + 0.4 * f);
        const src = Q.change[i] && Q.life[i] < Q.change[i] ? Q.c2 : Q.c1;
        A.pcolor[j] = src[j]; A.pcolor[j + 1] = src[j + 1]; A.pcolor[j + 2] = src[j + 2];
        if (Q.trail[i] && Math.random() < Q.trail[i] * 20 * dt * f)
          this.star(x, y, z, rnd(-0.01, 0.01), rnd(-0.01, 0.01), rnd(-0.02, 0), [src[j] * 0.9, src[j + 1] * 0.75, src[j + 2] * 0.55],
            rnd(0.5, 0.9), Q.size[i] * 0.55, { drag: 3, grav: 0.12, twinkle: Math.random() < 0.5 });
      }
      Q.P.dirty();
      if (this.crackles) { SFX.crackle(Math.min(6, this.crackles), 0.08); this.crackles = 0; }

      // дым: поднимается, расплывается, сносится, подсвечивается вспышками
      const M = this.M, B = M.P.a, dim = Lt.dim, fc = this.flashCol, fk = this.flash * 0.5;
      for (let i = 0; i < M.N; i++) {
        if (M.life[i] <= 0) { if (B.alpha[i] !== 0) { B.alpha[i] = 0; B.psize[i] = 0; } continue; }
        M.life[i] -= dt;
        if (M.life[i] <= 0) { B.alpha[i] = 0; B.psize[i] = 0; continue; }
        const j = i * 3, d = Math.exp(-0.8 * dt);
        M.vel[j] = M.vel[j] * d + 0.012 * dt; M.vel[j + 1] *= d; M.vel[j + 2] = M.vel[j + 2] * d + 0.02 * dt;
        B.position[j] += M.vel[j] * dt; B.position[j + 1] += M.vel[j + 1] * dt; B.position[j + 2] += M.vel[j + 2] * dt;
        const age = 1 - M.life[i] / M.max[i];
        B.psize[i] = M.size[i] + (M.size2[i] - M.size[i]) * Math.sqrt(age);
        B.alpha[i] = M.a0[i] * Math.min(1, age * 10) * Math.pow(1 - age, 1.5);
        const g = 0.7;
        B.pcolor[j] = Math.min(1, g + fc[0] * fk); B.pcolor[j + 1] = Math.min(1, g + fc[1] * fk); B.pcolor[j + 2] = Math.min(1, g + fc[2] * fk);
      }
      M.P.dirty();

      // свет на батарее и бумаге
      const Aamb = Math.min(1, dim + 0.5 * this.flash);
      this.amb.intensity = 0.6 * Aamb; this.dir.intensity = 0.9 * Aamb;
      this.pl.intensity = 1.6 * this.flash;
      this.pl.color.setRGB(this.flashCol[0], this.flashCol[1], this.flashCol[2], THREE.SRGBColorSpace);
      for (const g of this.glows) { g.t *= Math.exp(-dt * 2.0); g.m.material.opacity = 0.6 * g.k * g.t; }
      // тень от батареи отбегает в сторону, противоположную вспышке
      if (this.flashXY) {
        const [fx, fy, fz] = this.flashXY, L = Math.hypot(fx, fy) || 1, off = 0.06 + 0.08 / Math.max(0.2, fz);
        this.flashShadow.position.set(-fx / L * Math.min(off, 0.16), -fy / L * Math.min(off, 0.16), 0.0014);
        this.flashShadow.material.opacity = Math.min(0.4, this.flash * 0.45);
      }
    },
  });
})();
