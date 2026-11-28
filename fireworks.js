// Салют над листом: ракеты со шлейфом, разные виды разрывов, отсветы на бумаге.
AFRAME.registerComponent('fireworks', {
  init() {
    this.S = FX.sparks(9000);
    this.el.setObject3D('fw', this.S.pts);
    const N = this.S.N;
    this.vel = new Float32Array(N * 3);
    this.base = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.max = new Float32Array(N);
    this.drag = new Float32Array(N);
    this.grav = new Float32Array(N);
    this.trail = new Float32Array(N);   // вероятность оставить искру-след за кадр
    this.twinkle = new Uint8Array(N);
    this.cursor = 0;
    this.rockets = [];
    this.next = 0;
    // отсветы на бумаге
    this.glows = [];
    for (let i = 0; i < 6; i++) { const g = FX.glowSpot(); this.el.object3D.add(g); this.glows.push({ m: g, t: 0 }); }
    this.gi = 0;
  },

  spark(x, y, z, vx, vy, vz, c, life, size, o = {}) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.S.N;
    const a = this.S.a;
    a.position[i * 3] = x; a.position[i * 3 + 1] = y; a.position[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.base[i * 3] = c.r; this.base[i * 3 + 1] = c.g; this.base[i * 3 + 2] = c.b;
    this.life[i] = life; this.max[i] = life; a.psize[i] = size;
    this.drag[i] = o.drag ?? 1.6; this.grav[i] = o.grav ?? 0.35;
    this.trail[i] = o.trail ?? 0; this.twinkle[i] = o.twinkle ? 1 : 0;
  },

  flash(x, y, h, c) {
    const g = this.glows[this.gi]; this.gi = (this.gi + 1) % this.glows.length;
    g.m.position.set(x, y, 0.002);
    const s = 0.5 + h * 0.6; g.m.scale.set(s, s, 1);
    g.m.material.color.copy(c); g.t = 1;
  },

  burst(r) {
    const types = ['peony', 'peony', 'willow', 'ring', 'two', 'glitter', 'chrys'];
    const type = types[Math.floor(Math.random() * types.length)];
    const hue = Math.random();
    const c1 = new THREE.Color().setHSL(hue, 1, 0.6);
    const c2 = new THREE.Color().setHSL((hue + 0.45) % 1, 1, 0.6);
    const gold = new THREE.Color(1, 0.72, 0.3);
    const n = 140 + Math.floor(Math.random() * 80);
    const sp = 0.42 + Math.random() * 0.15;
    // ось кольца — случайная
    const ax = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
    const u1 = new THREE.Vector3().crossVectors(ax, new THREE.Vector3(0, 0, 1)).normalize();
    const u2 = new THREE.Vector3().crossVectors(ax, u1);
    for (let k = 0; k < n; k++) {
      let dx, dy, dz;
      if (type === 'ring') {
        const a = (k / n) * Math.PI * 2;
        dx = u1.x * Math.cos(a) + u2.x * Math.sin(a);
        dy = u1.y * Math.cos(a) + u2.y * Math.sin(a);
        dz = u1.z * Math.cos(a) + u2.z * Math.sin(a);
      } else {
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, q = Math.sqrt(1 - u * u);
        dx = q * Math.cos(a); dy = q * Math.sin(a); dz = u;
      }
      const s = sp * (type === 'ring' ? 1 : 0.85 + Math.random() * 0.3);
      if (type === 'willow') {
        this.spark(r.x, r.y, r.z, dx * s * .8, dy * s * .8, dz * s * .8, gold, 2.6 + Math.random(), 0.012,
          { drag: 2.2, grav: 0.22, trail: 0.5 });
      } else if (type === 'chrys') {
        this.spark(r.x, r.y, r.z, dx * s, dy * s, dz * s, c1, 1.6 + Math.random() * .5, 0.014,
          { trail: 0.45 });
      } else if (type === 'glitter') {
        this.spark(r.x, r.y, r.z, dx * s, dy * s, dz * s, k % 2 ? gold : new THREE.Color(1, 1, 1), 1.8 + Math.random() * .6, 0.016,
          { twinkle: true, trail: 0.15 });
      } else {
        const c = type === 'two' ? (k % 2 ? c1 : c2) : c1;
        this.spark(r.x, r.y, r.z, dx * s, dy * s, dz * s, c, 1.3 + Math.random() * .5, 0.018);
      }
    }
    // яркая вспышка в центре
    for (let k = 0; k < 6; k++) this.spark(r.x, r.y, r.z, 0, 0, 0, new THREE.Color(1, 1, 1), 0.15, 0.09);
    this.flash(r.x, r.y, r.z, type === 'willow' ? gold : c1);
  },

  launch(x, y) {
    this.rockets.push({
      x: x ?? (Math.random() - .5) * .6, y: y ?? (Math.random() - .5) * .6, z: 0,
      vx: (Math.random() - .5) * .05, vy: (Math.random() - .5) * .05,
      vz: 0.9 + Math.random() * .35, h: 0.45 + Math.random() * .4,
    });
  },

  tick(t, dtMs) {
    if (!this.el.object3D.visible) return;
    const dt = Math.min(dtMs, 50) / 1000;
    FX.updateScale(this.el, this.S.m);

    // ритм: обычные залпы + иногда «финал» из нескольких ракет сразу
    if (t > this.next) {
      if (Math.random() < 0.12) { for (let k = 0; k < 4; k++) this.launch(-0.3 + k * 0.2, (Math.random() - .5) * .3); this.next = t + 2200; }
      else { this.launch(); this.next = t + 500 + Math.random() * 700; }
    }

    const gold = new THREE.Color(1, 0.75, 0.4);
    this.rockets = this.rockets.filter(r => {
      r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.vz -= 0.25 * dt;
      // искрящий шлейф ракеты
      for (let k = 0; k < 2; k++)
        this.spark(r.x, r.y, r.z, (Math.random() - .5) * .05, (Math.random() - .5) * .05, -0.1 - Math.random() * .1,
          gold, 0.35 + Math.random() * .25, 0.01, { drag: 3, grav: 0.2 });
      if (r.z < r.h) return true;
      this.burst(r);
      return false;
    });

    const a = this.S.a, N = this.S.N;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) { if (a.alpha[i] !== 0) { a.alpha[i] = 0; a.position[i * 3 + 2] = 9999; } continue; }
      this.life[i] -= dt;
      const d = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 1] *= d; this.vel[i * 3 + 2] = this.vel[i * 3 + 2] * d - this.grav[i] * dt;
      const x = a.position[i * 3] += this.vel[i * 3] * dt;
      const y = a.position[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      let z = a.position[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (z < 0) { a.position[i * 3 + 2] = 0; this.life[i] = Math.min(this.life[i], 0.1); }  // упала на бумагу — гаснет
      const f = this.life[i] / this.max[i];
      let al = Math.min(1, f * 1.6);
      if (this.twinkle[i]) al *= Math.random() < 0.5 ? 1 : 0.15;
      a.alpha[i] = al;
      a.pcolor[i * 3] = this.base[i * 3]; a.pcolor[i * 3 + 1] = this.base[i * 3 + 1]; a.pcolor[i * 3 + 2] = this.base[i * 3 + 2];
      // след за искрой (ива, хризантема)
      if (this.trail[i] && Math.random() < this.trail[i] * f)
        this.spark(x, y, z, 0, 0, 0, { r: this.base[i * 3] * .9, g: this.base[i * 3 + 1] * .7, b: this.base[i * 3 + 2] * .5 },
          0.4 + Math.random() * .3, 0.008, { drag: 4, grav: 0.15 });
    }
    for (const k of ['position', 'pcolor', 'alpha', 'psize']) this.S.g.attributes[k].needsUpdate = true;

    for (const g of this.glows) { g.t = Math.max(0, g.t - dt * 1.3); g.m.material.opacity = 0.55 * g.t * g.t; }
  },
});
