// «Чистый лист» поверх метки. Цвет берётся с настоящей бумаги рядом с меткой (поля A4),
// края мягкие, а затемнение «вечера» и вспышки салюта ложатся на него так же, как на видео.
window.LIGHT = { dim: 1, flash: 0, color: [1, 1, 1] };   // общее освещение сцены (sRGB)

AFRAME.registerComponent('paper-cover', {
  init() {
    const S = 1.1;                                   // метка = 1, с запасом под мягкий край
    const geo = new THREE.PlaneGeometry(S, S, 1, 1); // вершины: ВЛ, ВП, НЛ, НП
    this.colors = new Float32Array(12).fill(0.8);
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, alphaMap: this.feather(S), transparent: true, depthWrite: false, toneMapped: false,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.z = 0.001;
    this.mesh.renderOrder = 1;
    this.el.setObject3D('paper', this.mesh);

    // откуда брать цвет бумаги: боковые поля листа (по 0.095 ширины метки с каждой стороны)
    this.samples = [[-0.547, 0.4], [0.547, 0.4], [-0.547, -0.4], [0.547, -0.4]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    this.paper = this.samples.map(() => [0.86, 0.86, 0.85]);
    this.seen = false;
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 6;
    this.ctx = this.cv.getContext('2d', { willReadFrequently: true });
    this.frame = 0;
    this.dimEl = document.getElementById('dim');
    this.tintEl = document.getElementById('tint');
    this.css = '';
    this.tmp = new THREE.Color();
    this.v = new THREE.Vector3();
  },

  // прозрачность: внутри метки — сплошной лист, к краям мягко растворяется в настоящей бумаге
  feather(S) {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'), img = x.createImageData(n, n);
    const inner = (0.505 / (S / 2)) * (n / 2), edge = n / 2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const d = Math.max(Math.abs(i + 0.5 - n / 2), Math.abs(j + 0.5 - n / 2));
      const t = Math.min(1, Math.max(0, (d - inner) / (edge - inner)));
      const a = 255 * (1 - t * t * (3 - 2 * t));
      const k = (j * n + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = a; img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
  },

  sample() {
    const video = document.querySelector('video');
    const sc = this.el.sceneEl;
    if (!video || !video.videoWidth || !sc.camera) return;
    const vr = video.getBoundingClientRect(), cr = sc.renderer.domElement.getBoundingClientRect();
    const W = video.videoWidth, H = video.videoHeight;
    const got = this.samples.map(p => {
      const v = this.v.copy(p).applyMatrix4(this.el.object3D.matrixWorld).project(sc.camera);
      if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) return null;
      const sx = (v.x + 1) / 2 * cr.width + cr.left, sy = (1 - v.y) / 2 * cr.height + cr.top;
      const vx = (sx - vr.left) / vr.width * W, vy = (sy - vr.top) / vr.height * H;
      const r = W * 0.012;
      if (vx - r < 0 || vy - r < 0 || vx + r > W || vy + r > H) return null;
      this.ctx.drawImage(video, vx - r, vy - r, 2 * r, 2 * r, 0, 0, 6, 6);
      const d = this.ctx.getImageData(0, 0, 6, 6).data;
      let R = 0, G = 0, B = 0;
      for (let k = 0; k < d.length; k += 4) { R += d[k]; G += d[k + 1]; B += d[k + 2]; }
      const n = (d.length / 4) * 255;
      return [R / n, G / n, B / n];
    });
    const ok = got.filter(Boolean);
    if (!ok.length) return;
    const L = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    const med = ok.map(L).sort((a, b) => a - b)[Math.floor(ok.length / 2)];
    const good = ok.filter(c => L(c) > med * 0.75);              // точка попала на стол или в тень — не берём
    const avg = [0, 1, 2].map(k => good.reduce((s, c) => s + c[k], 0) / good.length);
    const k = this.seen ? 0.3 : 1;                                // первый раз — сразу, дальше плавно
    got.forEach((c, i) => {
      const use = c && L(c) > med * 0.75 ? c : avg;
      for (let j = 0; j < 3; j++) this.paper[i][j] += (use[j] - this.paper[i][j]) * k;
    });
    this.seen = true;
  },

  tick() {
    const Lt = window.LIGHT;
    const A = Math.min(1, Lt.dim + 0.5 * Lt.flash);
    const o = Math.min(0.35, 0.28 * Lt.flash);
    const c = Lt.color;
    // видео: «вечер» и цветная вспышка (меняем стиль только когда он изменился)
    const css = `${(1 - A).toFixed(2)}|${o.toFixed(2)}|${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0}`;
    if (css !== this.css) {
      this.css = css;
      this.dimEl.style.opacity = (1 - A).toFixed(2);
      this.tintEl.style.opacity = o.toFixed(2);
      this.tintEl.style.backgroundColor = `rgb(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0})`;
    }
    if (!this.el.parentNode.object3D.visible) return;
    if (this.frame++ % 8 === 0) this.sample();
    // то же самое на нашем листе: затемнение, потом «экран» вспышки
    for (let i = 0; i < 4; i++) {
      const p = this.paper[i];
      const rgb = [0, 1, 2].map(j => { const v = p[j] * A; return 1 - (1 - v) * (1 - c[j] * o); });
      this.tmp.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
      this.colors[i * 3] = this.tmp.r; this.colors[i * 3 + 1] = this.tmp.g; this.colors[i * 3 + 2] = this.tmp.b;
    }
    this.mesh.geometry.attributes.color.needsUpdate = true;
  },
});
