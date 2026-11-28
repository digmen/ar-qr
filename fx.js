// Общие кирпичики: светящиеся искры, дым, мягкие пятна света.
// Лист — плоскость XY (ширина метки = 1), «вверх от бумаги» = +Z.
window.FX = (() => {
  const VERT = `
    attribute vec3 pcolor; attribute float alpha; attribute float psize;
    uniform float uScale; varying vec3 vC; varying float vA;
    void main() {
      vC = pcolor; vA = alpha;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = clamp(psize * 1.3 * uScale / max(-mv.z, 0.01), 0.0, 256.0);
      gl_Position = projectionMatrix * mv;
    }`;
  // искра: белое горячее ядро + цветное свечение
  const FRAG_SPARK = `
    varying vec3 vC; varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      if (d > 1.0) discard;
      float glow = exp(-d * d * 3.5);
      float core = exp(-d * d * 30.0);
      gl_FragColor = vec4(vC * glow * 1.3 + vec3(core * 0.9), vA);
    }`;
  // дым: мягкое пятно без ядра
  const FRAG_SMOKE = `
    varying vec3 vC; varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      if (d > 1.0) discard;
      float a = 1.0 - smoothstep(0.0, 1.0, d);
      gl_FragColor = vec4(vC, vA * a * a);
    }`;

  function points(N, kind) {
    const g = new THREE.BufferGeometry();
    const a = {
      position: new Float32Array(N * 3),
      pcolor: new Float32Array(N * 3),
      alpha: new Float32Array(N),
      psize: new Float32Array(N),
    };
    for (const k in a) g.setAttribute(k, new THREE.BufferAttribute(a[k], a[k].length === N * 3 ? 3 : 1));
    const smoke = kind === 'smoke';
    const m = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 } },
      vertexShader: VERT, fragmentShader: smoke ? FRAG_SMOKE : FRAG_SPARK,
      transparent: true, depthWrite: false,
      // только добавляем свет и НЕ трогаем прозрачность холста: иначе каждая искра
      // закрывает видео с камеры кругом и над столом видны чёрные ободки
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = smoke ? 6 : 10;
    return { pts, a, g, m, N, dirty() { for (const k in a) g.attributes[k].needsUpdate = true; } };
  }

  let tex = null;
  function glowTexture() {
    if (tex) return tex;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.18)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    tex = new THREE.CanvasTexture(c);
    return tex;
  }
  // мягкое пятно на бумаге: свет (additive) или тень (обычное смешивание, чёрное)
  function spot(kind) {
    const m = new THREE.MeshBasicMaterial({
      map: glowTexture(), transparent: true, depthWrite: false, opacity: 0, toneMapped: false,
      color: kind === 'shadow' ? 0x000000 : 0xffffff,
      blending: kind === 'shadow' ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    s.position.z = 0.0015;
    s.renderOrder = kind === 'shadow' ? 3 : 4;
    return s;
  }

  // размер точек в пикселях — от поля зрения камеры
  function updateScale(el, ...mats) {
    const cam = el.sceneEl.camera, r = el.sceneEl.renderer;
    if (!cam || !r) return;
    const s = r.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    for (const m of mats) m.uniforms.uScale.value = s;
  }
  return { points, spot, updateScale };
})();
