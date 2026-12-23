/* global THREE */
// 新井式回転抽選器（金属製・中が見えるタイプ）の3D演出。
// ドラムが回って球が混ざり、止まると出口の扉が開いて球が受け皿に出る。
// そのあとカメラが球に寄り、番号を表示する。
(() => {
  'use strict';
  if (!window.THREE) return;

  const TAU = Math.PI * 2;
  const DRUM_Y = 0.62;
  const R_IN = 1.02;
  const R_OUT = 1.62;
  const DISH_Y = -2.0;
  const DISH_Z = 0.98;
  const BALL_MAX = 500;
  const FOV = 30;
  const TAN_HALF = Math.tan((FOV * Math.PI) / 360);
  const WIDE_DIR = new THREE.Vector3(0.24, 0.15, 1).normalize();
  const ZOOM_DIR = new THREE.Vector3(-0.04, 0.52, 1).normalize();
  const WIDE_TARGET = new THREE.Vector3(0, -0.08, 0);
  const IDENTITY = new THREE.Quaternion();

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeOutCubic = (p) => 1 - Math.pow(1 - p, 3);
  const easeInOutCubic = (p) =>
    p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const smooth = (p) => p * p * (3 - 2 * p);

  /* ---------- 手続き的に作るテクスチャ ---------- */

  function makeTexture(w, h, draw, { srgb = true, aniso = 4 } = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = aniso;
    return t;
  }

  // 金属のヘアライン（ roughnessMap 用・リニア ）
  function brushedTexture() {
    return makeTexture(
      512,
      512,
      (g, w, h) => {
        g.fillStyle = '#8f8f8f';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 2800; i += 1) {
          const y = Math.random() * h;
          const x = Math.random() * w;
          const len = 40 + Math.random() * 300;
          const v = Math.random() < 0.5 ? 255 : 30;
          g.strokeStyle = `rgba(${v},${v},${v},${0.03 + Math.random() * 0.09})`;
          g.lineWidth = 0.6 + Math.random() * 1.3;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + len, y + (Math.random() - 0.5));
          g.stroke();
        }
      },
      { srgb: false },
    );
  }

  // 旋盤で削ったような同心円（ドラムの奥板）
  function spunTexture() {
    return makeTexture(512, 512, (g, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const grad = g.createRadialGradient(cx, cy, 8, cx, cy, w * 0.52);
      grad.addColorStop(0, '#66717e');
      grad.addColorStop(0.42, '#48515d');
      grad.addColorStop(1, '#2a3039');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      for (let r = 14; r < 256; r += 3.5) {
        g.strokeStyle = `rgba(215,228,240,${0.04 + Math.random() * 0.09})`;
        g.lineWidth = 0.8 + Math.random();
        g.beginPath();
        g.arc(cx, cy, r, 0, TAU);
        g.stroke();
      }
      for (let i = 0; i < 120; i += 1) {
        const a = Math.random() * TAU;
        g.strokeStyle = `rgba(235,242,250,${0.03 + Math.random() * 0.06})`;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16);
        g.lineTo(cx + Math.cos(a) * 252, cy + Math.sin(a) * 252);
        g.stroke();
      }
    });
  }

  // 縁の目盛り（透明地に刻印）
  function dialTexture() {
    return makeTexture(1024, 1024, (g, w) => {
      const c = w / 2;
      const px = w / 2 / 1.62;
      g.clearRect(0, 0, w, w);
      g.strokeStyle = 'rgba(12,15,20,0.72)';
      g.lineCap = 'butt';
      for (let i = 0; i < 120; i += 1) {
        const a = (i / 120) * TAU;
        const major = i % 5 === 0;
        const r1 = (major ? 1.25 : 1.32) * px;
        const r2 = (major ? 1.5 : 1.46) * px;
        g.lineWidth = major ? 4.5 : 2;
        g.beginPath();
        g.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
        g.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2);
        g.stroke();
      }
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(c, c, 1.54 * px, 0, TAU);
      g.stroke();
      g.beginPath();
      g.arc(c, c, 1.2 * px, 0, TAU);
      g.stroke();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * TAU + TAU / 24;
        g.fillStyle = 'rgba(12,15,20,0.6)';
        g.beginPath();
        g.arc(c + Math.cos(a) * 1.38 * px, c + Math.sin(a) * 1.38 * px, 5, 0, TAU);
        g.fill();
      }
    });
  }

  // ガラス面の映り込み
  function glareTexture() {
    return makeTexture(512, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      // 左上の大きなハイライト
      g.save();
      g.translate(w * 0.34, h * 0.27);
      g.rotate(-0.55);
      g.scale(1, 0.42);
      let gr = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.3);
      gr.addColorStop(0, 'rgba(255,255,255,0.62)');
      gr.addColorStop(0.45, 'rgba(222,236,255,0.22)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, w * 0.3, 0, TAU);
      g.fill();
      g.restore();
      // 右下の小さなハイライト
      g.save();
      g.translate(w * 0.7, h * 0.75);
      g.rotate(-0.55);
      g.scale(1, 0.3);
      gr = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.2);
      gr.addColorStop(0, 'rgba(255,255,255,0.36)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, w * 0.2, 0, TAU);
      g.fill();
      g.restore();
      // 斜めの細い映り込み
      const lin = g.createLinearGradient(0, 0, w, h);
      lin.addColorStop(0.28, 'rgba(255,255,255,0)');
      lin.addColorStop(0.36, 'rgba(255,255,255,0.1)');
      lin.addColorStop(0.4, 'rgba(255,255,255,0)');
      g.fillStyle = lin;
      g.fillRect(0, 0, w, h);
    });
  }

  // 真鍮の銘板
  function nameplateTexture() {
    return makeTexture(1024, 240, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#e6c67a');
      grad.addColorStop(0.35, '#c9a250');
      grad.addColorStop(0.62, '#e2bf70');
      grad.addColorStop(1, '#9d7a34');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i += 1) {
        const y = Math.random() * h;
        g.strokeStyle = `rgba(255,240,200,${0.03 + Math.random() * 0.06})`;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y + (Math.random() - 0.5) * 3);
        g.stroke();
      }
      g.strokeStyle = 'rgba(58,40,10,0.75)';
      g.lineWidth = 6;
      g.strokeRect(22, 20, w - 44, h - 40);
      g.lineWidth = 2;
      g.strokeRect(36, 33, w - 72, h - 66);

      g.fillStyle = '#2b1d07';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '700 84px "Yu Mincho", "Hiragino Mincho ProN", "MS PMincho", serif';
      g.fillText('新井式回転抽選器', w / 2, 92);
      g.font = '700 26px Georgia, "Times New Roman", serif';
      g.fillStyle = 'rgba(43,29,7,0.85)';
      g.fillText('A R A I   R O T A R Y   L O T T E R Y', w / 2, 158);
      g.font = '600 30px "Yu Mincho", "MS PMincho", serif';
      g.fillText('東京抽籤器研究所', w / 2, 198);

      // 四隅のネジ
      for (const [sx, sy] of [
        [58, 56],
        [w - 58, 56],
        [58, h - 56],
        [w - 58, h - 56],
      ]) {
        g.fillStyle = '#7d6226';
        g.beginPath();
        g.arc(sx, sy, 13, 0, TAU);
        g.fill();
        g.strokeStyle = '#3c2c0c';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(sx - 8, sy - 5);
        g.lineTo(sx + 8, sy + 5);
        g.stroke();
      }
    });
  }

  // ドラムの中の球（アイボリーに帯）
  function ballTexture() {
    return makeTexture(256, 128, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fffdf6');
      grad.addColorStop(0.5, '#f5f0e3');
      grad.addColorStop(1, '#e4dece');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(140,132,112,0.5)';
      g.fillRect(0, 58, w, 2);
      g.fillRect(0, 70, w, 2);
      g.fillStyle = 'rgba(150,142,122,0.28)';
      g.fillRect(0, 60, w, 10);
      // 小さな印刷マーク
      for (const x of [32, 96, 160, 224]) {
        g.strokeStyle = 'rgba(72,84,102,0.55)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, 65, 9, 0, TAU);
        g.stroke();
        g.fillStyle = 'rgba(72,84,102,0.5)';
        g.beginPath();
        g.arc(x, 65, 3, 0, TAU);
        g.fill();
      }
    });
  }

  // 当たり球（番号入り）。赤道に 4 か所、上下に小さめを配置する
  function winnerTexture(number, accent) {
    return makeTexture(2048, 1024, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fffef8');
      grad.addColorStop(0.5, '#f8f3e5');
      grad.addColorStop(1, '#ebe4d2');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      // 極の色帯
      g.fillStyle = accent;
      g.fillRect(0, 0, w, 84);
      g.fillRect(0, h - 84, w, 84);
      g.fillStyle = 'rgba(30,30,34,0.5)';
      g.fillRect(0, 84, w, 6);
      g.fillRect(0, h - 90, w, 6);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(0, 18, w, 8);
      g.fillRect(0, h - 26, w, 8);

      const badge = (x, y, R, text) => {
        g.save();
        g.beginPath();
        g.arc(x, y, R, 0, TAU);
        g.fillStyle = '#fffdf7';
        g.fill();
        g.lineWidth = R * 0.16;
        g.strokeStyle = accent;
        g.stroke();
        g.lineWidth = R * 0.03;
        g.strokeStyle = 'rgba(40,42,48,0.5)';
        g.beginPath();
        g.arc(x, y, R * 0.79, 0, TAU);
        g.stroke();
        g.fillStyle = '#111319';
        const size = text.length > 2 ? R * 0.86 : text.length === 2 ? R * 1.02 : R * 1.14;
        g.font = `900 ${Math.round(size)}px "Segoe UI", "Arial Black", Arial, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, x, y + R * 0.05);
        g.restore();
      };

      const text = String(number);
      for (const x of [0, 512, 1024, 1536]) {
        badge(x, 512, 182, text);
        if (x === 0) badge(w, 512, 182, text);
      }
      for (const x of [256, 768, 1280, 1792]) {
        badge(x, 214, 138, text);
        badge(x, 810, 138, text);
      }
    });
  }

  // 環境マップ用の空（金属に映り込ませる）
  function environmentTexture() {
    return makeTexture(256, 256, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#f4f8ff');
      grad.addColorStop(0.32, '#b9c4d2');
      grad.addColorStop(0.5, '#6f7885');
      grad.addColorStop(0.58, '#3d434c');
      grad.addColorStop(1, '#0b0d11');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      const spot = g.createRadialGradient(w * 0.3, h * 0.2, 4, w * 0.3, h * 0.2, w * 0.22);
      spot.addColorStop(0, 'rgba(255,255,255,0.95)');
      spot.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = spot;
      g.fillRect(0, 0, w, h);
      const warm = g.createRadialGradient(w * 0.78, h * 0.42, 4, w * 0.78, h * 0.42, w * 0.2);
      warm.addColorStop(0, 'rgba(255,226,178,0.55)');
      warm.addColorStop(1, 'rgba(255,226,178,0)');
      g.fillStyle = warm;
      g.fillRect(0, 0, w, h);
    });
  }

  function shadowBlobTexture() {
    return makeTexture(
      256,
      256,
      (g, w, h) => {
        const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(0,0,0,0.62)');
        gr.addColorStop(0.55, 'rgba(0,0,0,0.3)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
      },
      { srgb: false },
    );
  }

  function buildEnvironment(renderer) {
    const envScene = new THREE.Scene();
    const skyTex = environmentTexture();
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(30, 32, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide }),
    );
    envScene.add(sky);

    const panelGeo = new THREE.BoxGeometry(1, 1, 1);
    const panels = [
      // [x, y, z, w, h, d, 明るさ]
      [7, 9, 9, 7, 4, 0.2, 5.5],
      [-10, 4, 5, 4, 7, 0.2, 3.4],
      [0, 12, -8, 10, 3, 0.2, 3.0],
      [-4, 2, 12, 3, 5, 0.2, 2.4],
      [9, -3, 3, 5, 0.6, 4, 2.0],
    ];
    for (const [x, y, z, w, h, d, power] of panels) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power) });
      const mesh = new THREE.Mesh(panelGeo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
    }

    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    sky.geometry.dispose();
    sky.material.dispose();
    panelGeo.dispose();
    return rt.texture;
  }

  /* ---------- 本体 ---------- */

  function create(canvas) {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return null;
    }
    if (!renderer.getContext()) return null;

    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.environment = buildEnvironment(renderer);

    const camera = new THREE.PerspectiveCamera(FOV, 1.6, 0.03, 90);

    /* ----- ライト ----- */
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(4.5, 7.5, 6.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4.2;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.bias = -0.0008;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xa8c4ff, 0.75);
    fillLight.position.set(-6, 2.5, 5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe8c8, 1.15);
    rimLight.position.set(-4, 3, -6);
    scene.add(rimLight);

    const frontLight = new THREE.DirectionalLight(0xffffff, 0.9);
    frontLight.position.set(-1.5, 1.5, 8);
    scene.add(frontLight);

    const dishLight = new THREE.PointLight(0xfff2dd, 0.55, 6, 2);
    dishLight.position.set(1.2, -1.2, 2.6);
    scene.add(dishLight);

    // ドラムの中を照らすランプ（外の影に負けないように）
    const innerLight = new THREE.PointLight(0xfff5e4, 1.0, 4.0, 1.7);
    innerLight.position.set(0.2, DRUM_Y + 0.3, 1.15);
    scene.add(innerLight);
    const innerFill = new THREE.PointLight(0xdfeaff, 0.55, 3.0, 1.8);
    innerFill.position.set(-0.45, DRUM_Y - 0.35, 0.05);
    scene.add(innerFill);

    /* ----- マテリアル ----- */
    const brushed = brushedTexture();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xd9dee4,
      metalness: 0.95,
      roughness: 0.5,
      roughnessMap: brushed,
      envMapIntensity: 1.18,
    });
    const polishedMat = new THREE.MeshStandardMaterial({
      color: 0xe8ebef,
      metalness: 1,
      roughness: 0.14,
      envMapIntensity: 1.35,
    });
    const steelDarkMat = new THREE.MeshStandardMaterial({
      color: 0x59616c,
      metalness: 0.92,
      roughness: 0.55,
      roughnessMap: brushed,
      envMapIntensity: 1.0,
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x2c323b,
      metalness: 0.85,
      roughness: 0.5,
      roughnessMap: brushed,
      envMapIntensity: 0.95,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd8b05c,
      metalness: 1,
      roughness: 0.22,
      envMapIntensity: 1.3,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d10,
      metalness: 0.4,
      roughness: 0.85,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x0e0f12,
      metalness: 0.0,
      roughness: 0.8,
    });
    const gripMat = new THREE.MeshPhysicalMaterial({
      color: 0x16181d,
      metalness: 0.1,
      roughness: 0.32,
      clearcoat: 0.7,
      clearcoatRoughness: 0.25,
      envMapIntensity: 1.1,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcfe4ff,
      metalness: 0,
      roughness: 0.04,
      transparent: true,
      opacity: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.7,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const backedGlassMat = glassMat.clone();
    backedGlassMat.side = THREE.FrontSide;

    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xff2fb3,
      emissive: 0xff2fb3,
      emissiveIntensity: 0.5,
      metalness: 0.55,
      roughness: 0.3,
    });

    const backMat = new THREE.MeshStandardMaterial({
      map: spunTexture(),
      metalness: 0.9,
      roughness: 0.42,
      envMapIntensity: 1.05,
    });

    /* ----- 台座と支柱 ----- */
    const stand = new THREE.Group();
    scene.add(stand);

    const addBox = (parent, mat, w, h, d, x, y, z, opts = {}) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 1, 1, 1), mat);
      mesh.position.set(x, y, z);
      if (opts.rx) mesh.rotation.x = opts.rx;
      if (opts.rz) mesh.rotation.z = opts.rz;
      mesh.castShadow = opts.cast !== false;
      mesh.receiveShadow = opts.receive !== false;
      parent.add(mesh);
      return mesh;
    };
    const addCyl = (parent, mat, rTop, rBot, h, x, y, z, opts = {}) => {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, h, opts.seg || 36, 1, !!opts.open),
        mat,
      );
      mesh.position.set(x, y, z);
      if (opts.rx) mesh.rotation.x = opts.rx;
      if (opts.rz) mesh.rotation.z = opts.rz;
      mesh.castShadow = opts.cast !== false;
      mesh.receiveShadow = opts.receive !== false;
      parent.add(mesh);
      return mesh;
    };

    // 土台
    addBox(stand, gunmetalMat, 4.34, 0.30, 2.5, 0, -2.32, 0.02);
    addBox(stand, steelDarkMat, 4.1, 0.055, 2.26, 0, -2.145, 0.02);
    addBox(stand, brassMat, 4.36, 0.022, 1.9, 0, -2.185, 0.02);
    addBox(stand, steelDarkMat, 4.5, 0.07, 2.62, 0, -2.505, 0.02);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCyl(stand, rubberMat, 0.15, 0.17, 0.1, sx * 1.9, -2.585, 0.02 + sz * 1.05, {
          seg: 24,
        });
      }
    }

    // 支柱と軸受け
    for (const side of [-1, 1]) {
      const x = side * 1.98;
      addBox(stand, steelDarkMat, 0.36, 2.72, 0.82, x, -0.82, 0);
      addBox(stand, gunmetalMat, 0.52, 0.18, 1.04, x, -2.1, 0);
      addCyl(stand, steelMat, 0.43, 0.43, 0.42, x, DRUM_Y, 0, { rz: Math.PI / 2, seg: 44 });
      addCyl(stand, brassMat, 0.3, 0.3, 0.1, x + side * 0.24, DRUM_Y, 0, {
        rz: Math.PI / 2,
        seg: 40,
      });
      addCyl(stand, polishedMat, 0.13, 0.13, 0.07, x + side * 0.3, DRUM_Y, 0, {
        rz: Math.PI / 2,
        seg: 28,
      });
      addCyl(stand, polishedMat, 0.045, 0.045, 0.05, x + side * 0.335, DRUM_Y, 0, {
        rz: Math.PI / 2,
        seg: 16,
      });
      // 軸
      addCyl(stand, polishedMat, 0.105, 0.105, 0.6, side * 1.74, DRUM_Y, 0, {
        rz: Math.PI / 2,
        seg: 28,
      });
    }

    // 銘板
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.62, 0.34),
      new THREE.MeshStandardMaterial({
        map: nameplateTexture(),
        metalness: 0.55,
        roughness: 0.36,
        envMapIntensity: 1.1,
      }),
    );
    plate.position.set(0, -2.335, 1.276);
    plate.receiveShadow = true;
    stand.add(plate);

    // 接地の影
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 4.2),
      new THREE.MeshBasicMaterial({
        map: shadowBlobTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      }),
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(0, -2.6, 0.35);
    scene.add(blob);

    /* ----- 受け皿 ----- */
    const dishProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.1, 0.004),
      new THREE.Vector2(0.26, 0.03),
      new THREE.Vector2(0.4, 0.085),
      new THREE.Vector2(0.52, 0.15),
      new THREE.Vector2(0.6, 0.2),
    ];
    const dishMat = steelMat.clone();
    dishMat.color.set(0xb4bcc6);
    dishMat.side = THREE.DoubleSide;
    dishMat.roughness = 0.34;
    const dish = new THREE.Mesh(new THREE.LatheGeometry(dishProfile, 72), dishMat);
    dish.position.set(0, DISH_Y, DISH_Z);
    dish.castShadow = true;
    dish.receiveShadow = true;
    scene.add(dish);

    const dishInset = new THREE.Mesh(new THREE.TorusGeometry(0.598, 0.028, 16, 96), polishedMat);
    dishInset.rotation.x = Math.PI / 2;
    dishInset.position.set(0, DISH_Y + 0.202, DISH_Z);
    dishInset.castShadow = true;
    scene.add(dishInset);

    // 受け皿の脚
    addCyl(scene, steelDarkMat, 0.22, 0.36, 0.24, 0, DISH_Y - 0.13, DISH_Z, { seg: 40 });
    addCyl(scene, brassMat, 0.37, 0.37, 0.035, 0, DISH_Y - 0.255, DISH_Z, { seg: 48 });
    // 受け皿の内側のくぼみ
    const dishRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 10, 72), darkMat);
    dishRing.rotation.x = Math.PI / 2;
    dishRing.position.set(0, DISH_Y + 0.02, DISH_Z);
    scene.add(dishRing);

    /* ----- 回転するドラム ----- */
    const drum = new THREE.Group();
    drum.position.set(0, DRUM_Y, 0);
    scene.add(drum);

    // 外周の金属バンド（軸はZ）
    const bandGeo = new THREE.CylinderGeometry(R_OUT, R_OUT, 0.78, 128, 1, true);
    bandGeo.rotateX(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, steelMat);
    band.castShadow = false;
    band.receiveShadow = true;
    drum.add(band);

    // 奥の板と内壁
    const backPlate = new THREE.Mesh(new THREE.CircleGeometry(1.1, 96), backMat);
    backPlate.position.z = -0.3;
    backPlate.receiveShadow = false;
    drum.add(backPlate);
    for (const ringR of [0.42, 0.76]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.022, 12, 96), polishedMat);
      rib.position.z = -0.288;
      drum.add(rib);
    }

    const innerWallGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.66, 96, 1, true);
    innerWallGeo.rotateX(Math.PI / 2);
    const innerWall = new THREE.Mesh(
      innerWallGeo,
      new THREE.MeshStandardMaterial({
        color: 0x59626e,
        metalness: 0.85,
        roughness: 0.5,
        roughnessMap: brushed,
        side: THREE.BackSide,
        envMapIntensity: 1.1,
      }),
    );
    innerWall.position.z = 0.03;
    drum.add(innerWall);

    // 前面の縁（ベゼル）
    const bezel = new THREE.Mesh(new THREE.RingGeometry(1.08, R_OUT, 128, 1), steelMat);
    bezel.position.z = 0.385;
    bezel.castShadow = false;
    bezel.receiveShadow = true;
    drum.add(bezel);

    const outerLip = new THREE.Mesh(new THREE.TorusGeometry(R_OUT, 0.062, 20, 128), polishedMat);
    outerLip.position.z = 0.385;
    outerLip.castShadow = false;
    drum.add(outerLip);

    const backLip = new THREE.Mesh(new THREE.TorusGeometry(R_OUT, 0.055, 18, 128), steelMat);
    backLip.position.z = -0.385;
    backLip.castShadow = false;
    drum.add(backLip);

    const innerLip = new THREE.Mesh(new THREE.TorusGeometry(1.075, 0.04, 18, 128), brassMat);
    innerLip.position.z = 0.365;
    innerLip.castShadow = false;
    drum.add(innerLip);

    // ベゼルの目盛り
    const dial = new THREE.Mesh(
      new THREE.RingGeometry(1.16, 1.58, 128, 1),
      new THREE.MeshBasicMaterial({
        map: dialTexture(),
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    );
    dial.position.z = 0.392;
    dial.renderOrder = 1;
    drum.add(dial);

    // テーマ色の細いリング
    const accentRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.011, 8, 128), accentMat);
    accentRing.position.z = 0.393;
    accentRing.renderOrder = 1;
    drum.add(accentRing);

    // ガラスと映り込み
    const glass = new THREE.Mesh(new THREE.CircleGeometry(1.082, 96), backedGlassMat);
    glass.position.z = 0.33;
    glass.renderOrder = 1;
    drum.add(glass);

    const glare = new THREE.Mesh(
      new THREE.CircleGeometry(1.078, 96),
      new THREE.MeshBasicMaterial({
        map: glareTexture(),
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glare.position.z = 0.336;
    glare.renderOrder = 2;
    drum.add(glare);

    // リベットとボルト（回転が見て分かるように）
    const dummy = new THREE.Object3D();
    const ringOf = (count, radius, z, size, mat, phase = 0, squash = 0.55) => {
      const inst = new THREE.InstancedMesh(
        new THREE.SphereGeometry(size, 10, 8),
        mat,
        count,
      );
      for (let i = 0; i < count; i += 1) {
        const a = phase + (i / count) * TAU;
        dummy.position.set(Math.cos(a) * radius, Math.sin(a) * radius, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, squash);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.castShadow = false;
      drum.add(inst);
      return inst;
    };
    ringOf(24, 1.495, 0.403, 0.034, polishedMat, 0.06);
    ringOf(32, 1.632, 0.2, 0.03, steelDarkMat, 0.02);
    ringOf(32, 1.632, -0.2, 0.03, steelDarkMat, 0.02);
    ringOf(20, 1.632, 0, 0.036, brassMat, 0.12);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);

    // 出口（正面下）の枠と扉
    const gate = new THREE.Group();
    gate.position.set(0, -1.35, 0.39);
    drum.add(gate);
    const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.018), brassMat);
    gateFrame.position.z = 0.008;
    gateFrame.castShadow = true;
    gate.add(gateFrame);
    const gateHole = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.31, 0.012), darkMat);
    gateHole.position.z = 0.018;
    gate.add(gateHole);

    const door = new THREE.Group();
    door.position.set(0, -1.19, 0.412);
    drum.add(door);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.31, 0.028), steelDarkMat);
    doorPanel.position.set(0, -0.155, 0);
    doorPanel.castShadow = true;
    door.add(doorPanel);
    const doorStripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.032), accentMat);
    doorStripe.position.set(0, -0.155, 0.002);
    door.add(doorStripe);
    const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 12), brassMat);
    doorKnob.position.set(0, -0.27, 0.03);
    door.add(doorKnob);

    // ハンドル（ドラムと一緒に回る）
    const handle = new THREE.Group();
    drum.add(handle);
    const hub = addCyl(handle, brassMat, 0.14, 0.14, 0.16, 1.5, 0, 0.44, {
      rx: Math.PI / 2,
      seg: 32,
    });
    hub.castShadow = true;
    addBox(handle, polishedMat, 0.62, 0.15, 0.09, R_OUT + 0.2, 0, 0.5);
    addCyl(handle, gripMat, 0.085, 0.09, 0.44, 2.03, 0, 0.77, { rx: Math.PI / 2, seg: 28 });
    addCyl(handle, brassMat, 0.1, 0.1, 0.045, 2.03, 0, 0.555, { rx: Math.PI / 2, seg: 28 });
    addCyl(handle, brassMat, 0.095, 0.095, 0.045, 2.03, 0, 0.995, { rx: Math.PI / 2, seg: 28 });
    const gripCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 28, 20, 0, TAU, 0, Math.PI / 2),
      gripMat,
    );
    gripCap.rotation.x = Math.PI / 2;
    gripCap.position.set(2.03, 0, 1.015);
    gripCap.castShadow = true;
    handle.add(gripCap);

    /* ----- 球 ----- */
    let ballR = 0.1;
    const balls = [];
    let theta = 0;
    let omega = 0;

    const ballMat = new THREE.MeshPhysicalMaterial({
      map: ballTexture(),
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.15,
    });
    const sphereGeo = new THREE.SphereGeometry(1, 16, 12);
    const ballMesh = new THREE.InstancedMesh(sphereGeo, ballMat, BALL_MAX);
    ballMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ballMesh.castShadow = false;
    ballMesh.receiveShadow = false;
    ballMesh.frustumCulled = false;
    ballMesh.count = 0;
    scene.add(ballMesh);

    // 当たり球
    const winnerMat = new THREE.MeshPhysicalMaterial({
      map: winnerTexture(1, '#ff2fb3'),
      roughness: 0.2,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.2,
    });
    const winner = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), winnerMat);
    winner.visible = false;
    winner.castShadow = true;
    scene.add(winner);

    /* ----- 物理（ドラム内の球） ----- */
    const grid = new Map();
    function stepPhysics(h, wallOmega) {
      const n = balls.length;
      if (!n) return;
      const lim = R_IN - ballR;
      const g = 17;
      const gx = -Math.sin(theta) * g;
      const gy = -Math.cos(theta) * g;
      const drag = Math.exp(-0.55 * h);
      const wallV = wallOmega * lim;
      const lim2 = lim * lim;
      for (let i = 0; i < n; i += 1) {
        const b = balls[i];
        b.vx += gx * h;
        b.vy += gy * h;
        b.vx *= drag;
        b.vy *= drag;
        b.x += b.vx * h;
        b.y += b.vy * h;
        const d2 = b.x * b.x + b.y * b.y;
        if (d2 > lim2) {
          const d = Math.sqrt(d2) || 1;
          const nx = b.x / d;
          const ny = b.y / d;
          b.x = nx * lim;
          b.y = ny * lim;
          const vn = b.vx * nx + b.vy * ny;
          const tx = -ny;
          const ty = nx;
          const vt = b.vx * tx + b.vy * ty;
          const nt = vt + (wallV - vt) * Math.min(1, 8 * h);
          if (vn > 0) {
            const bounce = -vn * 0.2;
            b.vx = nx * bounce + tx * nt;
            b.vy = ny * bounce + ty * nt;
          }
        }
        b.spin += (b.vx * 0.7 + b.vy * 0.35) * h;
      }

      // 球どうしの反発（グリッドで近所だけ見る）
      const cell = Math.max(0.04, ballR * 2);
      grid.clear();
      for (let i = 0; i < n; i += 1) {
        const b = balls[i];
        const key = (Math.floor(b.x / cell) + 64) * 256 + (Math.floor(b.y / cell) + 64);
        const arr = grid.get(key);
        if (arr) arr.push(i);
        else grid.set(key, [i]);
      }
      const minD = ballR * 1.96;
      const minD2 = minD * minD;
      for (let i = 0; i < n; i += 1) {
        const a = balls[i];
        const cx = Math.floor(a.x / cell);
        const cy = Math.floor(a.y / cell);
        for (let ox = -1; ox <= 1; ox += 1) {
          for (let oy = -1; oy <= 1; oy += 1) {
            const arr = grid.get((cx + ox + 64) * 256 + (cy + oy + 64));
            if (!arr) continue;
            for (let k = 0; k < arr.length; k += 1) {
              const j = arr[k];
              if (j <= i) continue;
              const b = balls[j];
              let dx = b.x - a.x;
              let dy = b.y - a.y;
              const d2 = dx * dx + dy * dy;
              if (d2 >= minD2) continue;
              let d = Math.sqrt(d2);
              if (d < 1e-5) {
                dx = (Math.random() - 0.5) * 0.01;
                dy = 0.01;
                d = Math.hypot(dx, dy);
              }
              const nx = dx / d;
              const ny = dy / d;
              const push = (minD - d) * 0.42;
              a.x -= nx * push;
              a.y -= ny * push;
              b.x += nx * push;
              b.y += ny * push;
              const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (rvn < 0) {
                const imp = rvn * 0.55;
                a.vx += nx * imp;
                a.vy += ny * imp;
                b.vx -= nx * imp;
                b.vy -= ny * imp;
              }
            }
          }
        }
      }
      for (let i = 0; i < n; i += 1) {
        const b = balls[i];
        const d2 = b.x * b.x + b.y * b.y;
        if (d2 > lim2) {
          const d = Math.sqrt(d2);
          b.x *= lim / d;
          b.y *= lim / d;
        }
      }
    }

    function settle(steps) {
      const h = 1 / 60;
      for (let i = 0; i < steps; i += 1) stepPhysics(h, 0);
    }

    function rebuildBalls(n) {
      ballR = clamp(R_IN * Math.sqrt(0.85 / Math.max(n, 1)), 0.04, 0.27);
      balls.length = 0;
      for (let i = 0; i < n; i += 1) {
        const a = Math.random() * TAU;
        const rr = Math.sqrt(Math.random()) * R_IN * 0.82;
        balls.push({
          x: Math.cos(a) * rr,
          y: Math.sin(a) * rr,
          z: -0.2 + Math.random() * 0.42,
          vx: 0,
          vy: 0,
          spin: Math.random() * TAU,
        });
      }
      winner.scale.setScalar(ballR);
      settle(85);
      syncInstances();
    }

    function syncInstances() {
      const n = balls.length;
      ballMesh.count = n;
      for (let i = 0; i < n; i += 1) {
        const b = balls[i];
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, 0, b.spin);
        dummy.scale.setScalar(ballR);
        dummy.updateMatrix();
        ballMesh.setMatrixAt(i, dummy.matrix);
      }
      ballMesh.instanceMatrix.needsUpdate = true;
    }

    function setBalls(n) {
      n = clamp(Math.round(n) || 0, 0, BALL_MAX);
      if (n === balls.length) {
        winner.scale.setScalar(ballR);
        return;
      }
      rebuildBalls(n);
    }

    /* ----- カメラ ----- */
    const widePos = new THREE.Vector3();
    const zoomPos = new THREE.Vector3();
    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    const restPoint = new THREE.Vector3(0, DISH_Y + 0.012 + ballR, DISH_Z);
    let cameraBlend = 0;
    let zoomPush = 0;

    function restY() {
      return DISH_Y + 0.012 + ballR;
    }

    function applyCamera() {
      const aspect = camera.aspect || 1;
      const halfH = 2.9;
      const halfW = 2.62;
      const dist = Math.max(halfH / TAN_HALF, halfW / (TAN_HALF * aspect)) * 1.02;
      widePos.copy(WIDE_DIR).multiplyScalar(dist).add(WIDE_TARGET);
      restPoint.set(0, restY(), DISH_Z);
      const zoomDist = Math.max(0.42, (ballR / 0.38) / TAN_HALF) * (1 - 0.06 * smooth(zoomPush));
      zoomPos.copy(ZOOM_DIR).multiplyScalar(zoomDist).add(restPoint);

      const k = easeInOutCubic(clamp(cameraBlend, 0, 1));
      camPos.lerpVectors(widePos, zoomPos, k);
      camLook.lerpVectors(WIDE_TARGET, restPoint, k);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }

    function render() {
      applyCamera();
      renderer.render(scene, camera);
    }

    /* ----- アニメーション ----- */
    let mode = 'idle'; // idle | spin | release
    let anim = null;
    let raf = 0;
    let lastT = 0;
    let physAcc = 0;

    let spinT = 0;
    let spinDur = 1;
    let spinT1 = 0;
    let spinT3 = 0;
    let spinW = 0;
    let spinTarget = 0;
    let stopping = false;
    let stopDecel = 20;

    let releaseT = 0;
    let releaseDur = 0.6;
    let holdDur = 0;
    let releaseCurve = null;
    const rollQuat = new THREE.Quaternion();
    const tmpEuler = new THREE.Euler();

    function simulate(dt) {
      physAcc += dt;
      const h = 1 / 120;
      let steps = 0;
      while (physAcc >= h && steps < 4) {
        stepPhysics(h, omega);
        physAcc -= h;
        steps += 1;
      }
      if (physAcc > h) physAcc = 0;
    }

    function finishSpin() {
      theta = spinTarget % TAU;
      drum.rotation.z = theta;
      omega = 0;
      mode = 'idle';
      const r = anim.resolve;
      anim = null;
      r('ok');
    }

    function startLoop() {
      if (!raf) {
        lastT = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }

    function frame(now) {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      const keep = tick(dt);
      render();
      if (keep) raf = requestAnimationFrame(frame);
    }

    function tick(dt) {
      if (!anim) return false;
      if (anim.type === 'spin') {
        const a = anim;
        spinT += dt;
        if (a.manual) {
          if (!stopping) {
            omega = Math.min(11.5, omega + 55 * dt);
            theta += omega * dt;
            if (a.shouldStop() && omega > 3.5) {
              stopping = true;
              const guess = omega * omega / (2 * 20);
              spinTarget = Math.ceil((theta + guess) / TAU) * TAU;
              stopDecel = clamp(omega * omega / (2 * Math.max(0.25, spinTarget - theta)), 8, 60);
            }
          } else {
            omega = Math.max(0, omega - stopDecel * dt);
            theta += omega * dt;
            if (theta >= spinTarget || omega <= 0) {
              simulate(dt);
              syncInstances();
              finishSpin();
              return false;
            }
          }
        } else {
          if (spinT < spinT1) omega = spinW * (spinT / spinT1);
          else if (spinT < spinDur - spinT3) omega = spinW;
          else omega = Math.max(0, spinW * ((spinDur - spinT) / spinT3));
          theta += omega * dt;
          if (spinT >= spinDur) {
            simulate(dt);
            syncInstances();
            finishSpin();
            return false;
          }
        }
        drum.rotation.z = theta;
        simulate(dt);
        syncInstances();
        if (a.isCancelled && a.isCancelled()) {
          cancel();
          return false;
        }
        return mode === 'spin';
      }

      if (anim.type === 'release') {
        const a = anim;
        releaseT += dt;
        const p = clamp(releaseT / releaseDur, 0, 1);
        const q = holdDur > 0 ? clamp((releaseT - releaseDur) / holdDur, 0, 1) : 1;
        simulate(dt);

        // 扉
        const open = p < 0.16 ? easeOutCubic(p / 0.16) : p < 0.64 ? 1 : p < 0.86 ? 1 - smooth((p - 0.64) / 0.22) : 0;
        door.rotation.x = -2.05 * open;

        // 球の動き（出口から受け皿まで）
        const u = clamp((p - 0.08) / 0.6, 0, 1);
        const ue = smooth(u);
        if (releaseCurve) {
          winner.position.copy(releaseCurve.getPoint(ue));
        }
        // カメラを球に寄せる（球が落ち着く前から始めて、ゆっくり寄りきる）
        const zoomK = easeInOutCubic(clamp((p - 0.4) / 0.6, 0, 1));
        tmpEuler.set(17 * ue, 0, 4.5 * ue);
        rollQuat.setFromEuler(tmpEuler);
        winner.quaternion.copy(rollQuat).slerp(IDENTITY, zoomK);
        cameraBlend = zoomK;

        // 寄りきったあとは、番号がよく見えるように少しだけさらに寄る
        const qE = easeOutCubic(q);
        zoomPush = p >= 1 ? qE : 0;

        // 残りの球も落ち着かせる
        syncInstances();

        if (a.isCancelled && a.isCancelled()) {
          cancel();
          return false;
        }
        if (releaseT >= releaseDur + holdDur) {
          winner.position.set(0, restY(), DISH_Z);
          winner.quaternion.identity();
          cameraBlend = 1;
          zoomPush = 1;
          mode = 'idle';
          const r = a.resolve;
          anim = null;
          r('ok');
          return false;
        }
        return true;
      }
      return false;
    }

    /* ----- 公開する操作 ----- */

    function spin({ duration = 900, manual = false, isCancelled, shouldStop }) {
      return new Promise((resolve) => {
        theta = 0;
        omega = 0;
        spinT = 0;
        stopping = false;
        physAcc = 0;
        door.rotation.x = 0;
        winner.visible = false;
        cameraBlend = 0;
        zoomPush = 0;
        mode = 'spin';
        spinDur = Math.max(0.35, duration / 1000);
        if (!manual) {
          // 2回転（短いときは1回転）で、きっかり 0 (mod 2π) に止まる
          const revs = spinDur >= 0.85 ? 2 : 1;
          spinTarget = TAU * revs;
          spinT1 = spinDur * 0.16;
          spinT3 = spinDur * 0.3;
          spinW = spinTarget / (spinDur - spinT1 / 2 - spinT3 / 2);
        }
        anim = { type: 'spin', resolve, manual, shouldStop: shouldStop || (() => false), isCancelled };
        startLoop();
      });
    }

    function setTarget(number, accent) {
      const tex = winnerTexture(String(number), accent || '#ff2fb3');
      if (winnerMat.map) winnerMat.map.dispose();
      winnerMat.map = tex;
      winnerMat.needsUpdate = true;
      winner.scale.setScalar(ballR);
    }

    // 球を出して寄せる時間（duration）と、寄った球を見せる時間（hold）
    function release({ duration = 600, hold = 600, isCancelled }) {
      return new Promise((resolve) => {
        // 出口に一番近い球を1つ取り出して、当たり球にする
        let idx = -1;
        let best = Infinity;
        for (let i = 0; i < balls.length; i += 1) {
          const b = balls[i];
          const d = b.x * b.x * 0.6 + (b.y + R_IN - ballR) * (b.y + R_IN - ballR) + (b.z - 0.16) * (b.z - 0.16) * 0.3;
          if (d < best) {
            best = d;
            idx = i;
          }
        }
        let start = new THREE.Vector3(0, DRUM_Y - R_IN + ballR + 0.04, 0.16);
        if (idx >= 0) {
          const b = balls.splice(idx, 1)[0];
          start.set(b.x, DRUM_Y + b.y, b.z);
        }
        syncInstances();

        const gate = new THREE.Vector3(0, DRUM_Y - 1.36, 0.5);
        const entry = new THREE.Vector3(0, -1.62, 0.86);
        const rest = new THREE.Vector3(0, restY(), DISH_Z);
        releaseCurve = new THREE.CatmullRomCurve3(
          [start, new THREE.Vector3(0, DRUM_Y - 0.62, 0.24), gate, entry, rest],
          false,
          'centripetal',
        );

        winner.position.copy(start);
        winner.visible = true;
        winner.quaternion.identity();
        releaseT = 0;
        releaseDur = Math.max(0.3, duration / 1000);
        holdDur = Math.max(0, hold / 1000);
        physAcc = 0;
        cameraBlend = 0;
        zoomPush = 0;
        mode = 'release';
        anim = { type: 'release', resolve, isCancelled };
        startLoop();
      });
    }

    function cancel() {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      const pending = anim;
      anim = null;
      mode = 'idle';
      theta = 0;
      omega = 0;
      stopping = false;
      drum.rotation.z = 0;
      door.rotation.x = 0;
      winner.visible = false;
      cameraBlend = 0;
      zoomPush = 0;
      releaseCurve = null;
      if (pending && pending.resolve) pending.resolve('cancelled');
    }

    function resetView() {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      anim = null;
      mode = 'idle';
      theta = 0;
      omega = 0;
      stopping = false;
      physAcc = 0;
      drum.rotation.z = 0;
      door.rotation.x = 0;
      winner.visible = false;
      cameraBlend = 0;
      zoomPush = 0;
      releaseT = 0;
      releaseCurve = null;
    }

    function resize(w, h) {
      if (!(w > 1 && h > 1)) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    }

    function setPalette({ accent }) {
      if (!accent) return;
      accentMat.color.set(accent);
      accentMat.emissive.set(accent);
      if (mode === 'idle' && !anim) render();
    }

    // 初期状態
    rebuildBalls(75);
    resize(canvas.clientWidth || 640, canvas.clientHeight || 360);
    render();

    return {
      resize,
      setPalette,
      setBalls,
      spin,
      setTarget,
      release,
      cancel,
      resetView,
      showIdle: render,
      render,
    };
  }

  window.BingoMachine = { create };
})();
