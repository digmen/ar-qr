// Салют над листом: ракеты взлетают с бумаги (плоскость XY, вверх = +Z) и разрываются искрами.
AFRAME.registerComponent('fireworks', {
  init() {
    this.N = 3000;                                   // запас искр
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.N * 3); this.col = new Float32Array(this.N * 3);
    this.vel = new Float32Array(this.N * 3); this.life = new Float32Array(this.N); this.base = new Float32Array(this.N * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.PointsMaterial({ size: 0.035, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false;
    this.el.setObject3D('fw', this.points);
    this.rockets = []; this.next = 0; this.cursor = 0;
    this.pos.fill(9999);
  },
  spark(x, y, z, vx, vy, vz, r, g, b, life) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.N;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3);
    this.base.set([r, g, b], i * 3); this.life[i] = life;
  },
  tick(t, dtMs) {
    const dt = Math.min(dtMs, 50) / 1000;
    if (t > this.next) {                              // новая ракета
      this.next = t + 350 + Math.random() * 500;
      this.rockets.push({ x: (Math.random() - .5) * .7, y: (Math.random() - .5) * .7, z: 0,
        vz: 1.1 + Math.random() * .5, h: .55 + Math.random() * .45 });
    }
    this.rockets = this.rockets.filter(r => {
      r.z += r.vz * dt;
      this.spark(r.x, r.y, r.z, 0, 0, 0, 1, .8, .5, .25);          // хвост
      if (r.z < r.h) return true;
      const c = new THREE.Color().setHSL(Math.random(), 1, .6);   // взрыв
      const n = 160 + Math.random() * 120;
      for (let k = 0; k < n; k++) {
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = .45 + Math.random() * .2;
        const q = Math.sqrt(1 - u * u);
        this.spark(r.x, r.y, r.z, q * Math.cos(a) * s, q * Math.sin(a) * s, u * s, c.r, c.g, c.b, 1.4 + Math.random() * .6);
      }
      return false;
    });
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.pos[i * 3 + 2] = 9999; continue; }
      this.life[i] -= dt;
      this.vel[i * 3 + 2] -= .5 * dt;                                // гравитация к листу
      for (let k = 0; k < 3; k++) { this.vel[i * 3 + k] *= .985; this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt; }
      const f = Math.max(0, Math.min(1, this.life[i]));              // угасание
      for (let k = 0; k < 3; k++) this.col[i * 3 + k] = this.base[i * 3 + k] * f;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
});
