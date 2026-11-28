// Общие кирпичики: светящиеся точки с прозрачностью и мягкие пятна света на бумаге.
// Лист — плоскость XY (ширина 1), «вверх от бумаги» = +Z.
window.FX = (() => {
  function sparks(N) {
    const g = new THREE.BufferGeometry();
    const a = {
      position: new Float32Array(N * 3).fill(9999),
      pcolor: new Float32Array(N * 3),
      alpha: new Float32Array(N),
      psize: new Float32Array(N),
    };
    g.setAttribute('position', new THREE.BufferAttribute(a.position, 3));
    g.setAttribute('pcolor', new THREE.BufferAttribute(a.pcolor, 3));
    g.setAttribute('alpha', new THREE.BufferAttribute(a.alpha, 1));
    g.setAttribute('psize', new THREE.BufferAttribute(a.psize, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 } },
      vertexShader: `
        attribute vec3 pcolor; attribute float alpha; attribute float psize;
        uniform float uScale; varying vec3 vC; varying float vA;
        void main() {
          vC = pcolor; vA = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = psize * uScale / max(-mv.z, 0.01);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vC; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float glow = pow(1.0 - d, 1.8);
          float core = smoothstep(0.45, 0.0, d);
          gl_FragColor = vec4(mix(vC, vec3(1.0), core * 0.7), vA * glow);
        }`,
      transparent: true, depthWrite: false,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = 10;
    return { pts, a, g, m, N };
  }

  // Мягкое круглое пятно (для отсветов на бумаге и прожекторов)
  let glowTex = null;
  function glowTexture() {
    if (glowTex) return glowTex;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    glowTex = new THREE.CanvasTexture(c);
    return glowTex;
  }
  function glowSpot() {
    const m = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, opacity: 0 });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    s.position.z = 0.002; s.renderOrder = 5;
    return s;
  }

  // Размер точки в пикселях считается от поля зрения камеры
  function updateScale(el, mat) {
    const cam = el.sceneEl.camera, r = el.sceneEl.renderer;
    if (!cam || !r) return;
    mat.uniforms.uScale.value = r.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
  }
  return { sparks, glowSpot, updateScale };
})();
