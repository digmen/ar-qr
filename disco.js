// Дискотека на листе: зеркальный шар над бумагой, цветные лучи-прожекторы,
// пятна света, бегущие по бумаге, и «зайчики» от шара. Ритм 120 ударов в минуту.
AFRAME.registerComponent('disco', {
  init() {
    const root = this.el.object3D;
    this.ballZ = 0.42;

    // шар: тёмная сфера + сверкающие грани (точки на поверхности)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x8a8f99 }));
    ball.position.set(0, 0, this.ballZ);
    root.add(ball);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.4, 6), new THREE.MeshBasicMaterial({ color: 0x333333 }));
    str.rotation.x = Math.PI / 2; str.position.set(0, 0, this.ballZ + 0.27); root.add(str);

    this.F = FX.sparks(700);           // 400 граней шара + 300 зайчиков на бумаге
    root.add(this.F.pts);
    this.facets = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 400; i++) {
      const y = 1 - (i / 399) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
      this.facets.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(0.078));
    }
    this.dots = [];
    for (let i = 0; i < 300; i++) this.dots.push({ r: 0.05 + Math.sqrt(Math.random()) * 0.48, a: Math.random() * Math.PI * 2, h: Math.random() });

    // прожекторы: луч от шара к пятну на бумаге
    this.spots = [];
    for (let i = 0; i < 6; i++) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.07, 1, 20, 1, true),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      beam.geometry.translate(0, -0.5, 0);       // вершина конуса в начале координат
      beam.renderOrder = 8;
      const spot = FX.glowSpot(); spot.scale.set(0.3, 0.3, 1);
      root.add(beam); root.add(spot);
      this.spots.push({ beam, spot, p: i / 6, sx: 0.7 + Math.random() * .6, sy: 0.9 + Math.random() * .6 });
    }
    this.up = new THREE.Vector3(0, -1, 0);
  },

  tick(t) {
    if (!this.el.object3D.visible) return;
    FX.updateScale(this.el, this.F.m);
    const s = t / 1000;
    const beat = Math.pow(0.5 + 0.5 * Math.cos(s * Math.PI * 4), 3);   // 120 BPM
    const a = this.F.a;
    const rot = s * 0.8;

    // грани шара мерцают
    for (let i = 0; i < 400; i++) {
      const v = this.facets[i];
      const x = v.x * Math.cos(rot) - v.y * Math.sin(rot), y = v.x * Math.sin(rot) + v.y * Math.cos(rot);
      a.position[i * 3] = x; a.position[i * 3 + 1] = y; a.position[i * 3 + 2] = this.ballZ + v.z;
      const tw = Math.sin(i * 12.9898 + s * 9) > 0.6 ? 1 : 0.35;
      a.pcolor[i * 3] = 1; a.pcolor[i * 3 + 1] = 1; a.pcolor[i * 3 + 2] = 1;
      a.alpha[i] = tw; a.psize[i] = 0.012;
    }
    // зайчики на бумаге вращаются вокруг центра
    for (let k = 0; k < 300; k++) {
      const d = this.dots[k], i = 400 + k, an = d.a + rot;
      a.position[i * 3] = Math.cos(an) * d.r; a.position[i * 3 + 1] = Math.sin(an) * d.r; a.position[i * 3 + 2] = 0.003;
      const c = new THREE.Color().setHSL((d.h + s * 0.1) % 1, 0.9, 0.65);
      a.pcolor[i * 3] = c.r; a.pcolor[i * 3 + 1] = c.g; a.pcolor[i * 3 + 2] = c.b;
      a.alpha[i] = 0.55 + 0.45 * beat; a.psize[i] = 0.011;
    }
    for (const k of ['position', 'pcolor', 'alpha', 'psize']) this.F.g.attributes[k].needsUpdate = true;

    // прожекторы ездят по бумаге, цвет меняется
    const from = new THREE.Vector3(0, 0, this.ballZ);
    for (const sp of this.spots) {
      const px = 0.38 * Math.sin(s * sp.sx + sp.p * 6.28), py = 0.38 * Math.sin(s * sp.sy * 1.3 + sp.p * 9);
      const to = new THREE.Vector3(px, py, 0.002);
      const col = new THREE.Color().setHSL((sp.p + s * 0.07) % 1, 1, 0.55);
      sp.spot.position.copy(to);
      sp.spot.material.color.copy(col);
      sp.spot.material.opacity = 0.35 + 0.45 * beat;
      const dir = to.clone().sub(from), len = dir.length();
      sp.beam.position.copy(from);
      sp.beam.quaternion.setFromUnitVectors(this.up, dir.normalize());
      sp.beam.scale.set(1 + beat * 0.3, len, 1 + beat * 0.3);
      sp.beam.material.color.copy(col);
      sp.beam.material.opacity = 0.12 + 0.18 * beat;
    }
  },
});
