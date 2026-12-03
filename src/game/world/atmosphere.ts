import * as THREE from 'three';
import { WATER_Y } from './contract';
import type { WorldBuildContext, WorldRefs } from './types';

export function buildAtmosphereAndLighting(ctx: WorldBuildContext): Pick<
  WorldRefs,
  | 'nightLights'
  | 'fireflyPoints'
  | 'fireflyMat'
  | 'fireflyBase'
  | 'mistGroup'
  | 'mistMat'
  | 'mistData'
  | 'cloudGroup'
  | 'cloudMat'
  | 'cloudData'
  | 'leafPoints'
  | 'leafMat'
  | 'leafData'
  | 'nightSkyGroup'
  | 'starMat'
  | 'moonMat'
  | 'sunriseGroup'
  | 'sunriseDiscMat'
  | 'sunriseHaloMesh'
  | 'sunriseHaloMat'
  | 'skyDomeMat'
> {
  const { scene } = ctx;

  // 古城夜景暖色灯笼光源（傍晚渐亮、夜晚点亮中央棋盘与四门牌坊，保持棋盘清晰又具浓郁夜色）
  const nightLights: { light: THREE.PointLight; baseIntensity: number }[] = [];
  const addNightLight = (
    x: number,
    y: number,
    z: number,
    colorHex: number,
    baseIntensity: number,
    distance: number,
    decay = 1.4,
  ) => {
    const pt = new THREE.PointLight(colorHex, 0, distance, decay);
    pt.position.set(x, y, z);
    scene.add(pt);
    nightLights.push({ light: pt, baseIntensity });
  };
  // 中央骰台上方暖金广域主灯（零新增光源，调低衰减并抬高灯位以均匀照亮整个棋盘与外圈小熊）
  addNightLight(0, 6.0, 0, 0xffc872, 9.5, 25, 1.0);
  // 2 盏对角广域暖橘灯覆盖四座熊熊坊、庭院与城门（与自发光灯笼及隐藏灯带配合，兼顾夜景氛围与性能）
  addNightLight(6.4, 3.8, 6.4, 0xffa652, 5.5, 20.5, 1.1);
  addNightLight(-6.4, 3.8, -6.4, 0xffa652, 5.5, 20.5, 1.1);
  // 爱心古榕树灯笼暖光
  addNightLight(-11.5, 2.5, 0, 0xff9442, 2.6, 13.5, 1.4);

  // 夜景护城河与庭院周边漂浮萤火虫
  const fireflyCount = 68;
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflyBase: { x: number; y: number; z: number; phase: number; speed: number; radius: number }[] = [];
  for (let i = 0; i < fireflyCount; i++) {
    const ang = (i / fireflyCount) * Math.PI * 2 + Math.random() * 0.4;
    const rad = 9.2 + Math.random() * 9.5;
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    const fy = 0.65 + Math.random() * 2.5;
    fireflyBase.push({
      x: fx,
      y: fy,
      z: fz,
      phase: Math.random() * Math.PI * 2,
      speed: 0.65 + Math.random() * 0.85,
      radius: 0.25 + Math.random() * 0.45,
    });
    fireflyPos[i * 3] = fx;
    fireflyPos[i * 3 + 1] = fy;
    fireflyPos[i * 3 + 2] = fz;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  const ffCanvas = document.createElement('canvas');
  ffCanvas.width = ffCanvas.height = 64;
  const ffg = ffCanvas.getContext('2d')!;
  const ffGrad = ffg.createRadialGradient(32, 32, 2, 32, 32, 30);
  ffGrad.addColorStop(0, 'rgba(255, 248, 185, 1)');
  ffGrad.addColorStop(0.35, 'rgba(255, 220, 105, 0.85)');
  ffGrad.addColorStop(1, 'rgba(255, 180, 60, 0)');
  ffg.fillStyle = ffGrad;
  ffg.fillRect(0, 0, 64, 64);
  const ffTex = new THREE.CanvasTexture(ffCanvas);
  const fireflyMat = new THREE.PointsMaterial({
    map: ffTex,
    color: 0xffe680,
    size: 0.34,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const fireflyPoints = new THREE.Points(ffGeo, fireflyMat);
  fireflyPoints.visible = false;
  scene.add(fireflyPoints);

  // 1) 清晨护城河水雾轻纱
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = mistCanvas.height = 128;
  const mg = mistCanvas.getContext('2d')!;
  const mGrad = mg.createRadialGradient(64, 64, 6, 64, 64, 60);
  mGrad.addColorStop(0, 'rgba(255, 248, 236, 0.55)');
  mGrad.addColorStop(0.55, 'rgba(250, 242, 232, 0.22)');
  mGrad.addColorStop(1, 'rgba(250, 242, 232, 0)');
  mg.fillStyle = mGrad;
  mg.fillRect(0, 0, 128, 128);
  const mistTex = new THREE.CanvasTexture(mistCanvas);
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mistGroup = new THREE.Group();
  const mistData: { mesh: THREE.Mesh; ang: number; rad: number; speed: number; yBase: number; phase: number }[] = [];
  const mistGeo = new THREE.PlaneGeometry(3.4, 2.2);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
    const rad = 11.4 + Math.random() * 3.8;
    const mm = new THREE.Mesh(mistGeo, mistMat);
    mm.rotation.x = -Math.PI / 2;
    mm.rotation.z = ang;
    const yb = WATER_Y + 0.14 + Math.random() * 0.12;
    mm.position.set(Math.cos(ang) * rad, yb, Math.sin(ang) * rad);
    mistGroup.add(mm);
    mistData.push({
      mesh: mm,
      ang,
      rad,
      speed: 0.015 + Math.random() * 0.015,
      yBase: yb,
      phase: Math.random() * Math.PI * 2,
    });
  }
  scene.add(mistGroup);

  // 2) 中午高空立体棉花糖云朵
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const cloudData: { g: THREE.Group; xBase: number; zBase: number; yBase: number; speed: number; phase: number }[] = [];
  const puffGeo = new THREE.SphereGeometry(1, 14, 12);
  for (let i = 0; i < 5; i++) {
    const cg = new THREE.Group();
    const puffs: [number, number, number, number][] = [
      [0, 0, 0, 1.15],
      [-0.95, -0.18, 0.1, 0.88],
      [0.95, -0.15, -0.08, 0.92],
      [-0.45, 0.32, -0.15, 0.78],
      [0.48, 0.28, 0.15, 0.74],
    ];
    for (const [px, py, pz, ps] of puffs) {
      const pm = new THREE.Mesh(puffGeo, cloudMat);
      pm.scale.set(ps * 1.15, ps * 0.72, ps * 0.95);
      pm.position.set(px, py, pz);
      cg.add(pm);
    }
    const xb = -24 + i * 12 + (Math.random() - 0.5) * 4;
    const zb = -18 + (i % 2 === 0 ? -4 : 6) + (Math.random() - 0.5) * 6;
    const yb = 11.8 + Math.random() * 2.4;
    cg.position.set(xb, yb, zb);
    cg.scale.setScalar(0.95 + Math.random() * 0.35);
    cloudGroup.add(cg);
    cloudData.push({
      g: cg,
      xBase: xb,
      zBase: zb,
      yBase: yb,
      speed: 0.35 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
    });
  }
  scene.add(cloudGroup);

  // 3) 下午随风飘落的银杏叶与花瓣雨
  const leafCount = 84;
  const leafPos = new Float32Array(leafCount * 3);
  const leafCols = new Float32Array(leafCount * 3);
  const leafData: { x: number; y: number; z: number; vx: number; vy: number; vz: number; phase: number }[] = [];
  const leafPalette = [
    new THREE.Color(0xffb84d),
    new THREE.Color(0xf59e42),
    new THREE.Color(0xf7a8b8),
    new THREE.Color(0xffd269),
  ];
  for (let i = 0; i < leafCount; i++) {
    const lx = (Math.random() - 0.5) * 28;
    const lz = (Math.random() - 0.5) * 28;
    const ly = 0.4 + Math.random() * 6.8;
    leafData.push({
      x: lx,
      y: ly,
      z: lz,
      vx: 0.45 + Math.random() * 0.35,
      vy: 0.52 + Math.random() * 0.38,
      vz: 0.18 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
    });
    leafPos[i * 3] = lx;
    leafPos[i * 3 + 1] = ly;
    leafPos[i * 3 + 2] = lz;
    const c = leafPalette[i % leafPalette.length];
    leafCols[i * 3] = c.r;
    leafCols[i * 3 + 1] = c.g;
    leafCols[i * 3 + 2] = c.b;
  }
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
  leafGeo.setAttribute('color', new THREE.BufferAttribute(leafCols, 3));
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = leafCanvas.height = 48;
  const lg = leafCanvas.getContext('2d')!;
  lg.translate(24, 24);
  lg.rotate(0.4);
  lg.fillStyle = '#ffffff';
  lg.beginPath();
  lg.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2);
  lg.fill();
  const leafTex = new THREE.CanvasTexture(leafCanvas);
  const leafMat = new THREE.PointsMaterial({
    map: leafTex,
    vertexColors: true,
    size: 0.28,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const leafPoints = new THREE.Points(leafGeo, leafMat);
  leafPoints.visible = false;
  scene.add(leafPoints);

  // 4) 夜晚闪烁星空与暖白弯月
  const nightSkyGroup = new THREE.Group();
  const starCount = 115;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = 0.2 + Math.random() * 0.72;
    const r = 34 + Math.random() * 10;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = 10 + Math.cos(phi) * r * 0.65;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    map: ffTex,
    color: 0xeaf2ff,
    size: 0.42,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  nightSkyGroup.add(starPoints);

  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const moonMesh = new THREE.Mesh(new THREE.CircleGeometry(1.75, 28), moonMat);
  moonMesh.position.set(-16, 20.5, -24);
  moonMesh.lookAt(0, 0, 0);
  nightSkyGroup.add(moonMesh);
  nightSkyGroup.visible = false;
  scene.add(nightSkyGroup);

  // 5) 清晨东方日出太阳与柔粉金晨曦光晕
  const sunriseGroup = new THREE.Group();
  sunriseGroup.position.set(32, 9.2, 14);
  const sunriseDiscMat = new THREE.MeshBasicMaterial({
    color: 0xffe6b3,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    fog: false,
  });
  const sunriseDiscMesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 18), sunriseDiscMat);
  sunriseGroup.add(sunriseDiscMesh);

  const shCanvas = document.createElement('canvas');
  shCanvas.width = shCanvas.height = 128;
  const shg = shCanvas.getContext('2d')!;
  const shGrad = shg.createRadialGradient(64, 64, 6, 64, 64, 63);
  shGrad.addColorStop(0, 'rgba(255, 244, 204, 0.92)');
  shGrad.addColorStop(0.28, 'rgba(255, 198, 146, 0.65)');
  shGrad.addColorStop(0.62, 'rgba(255, 158, 168, 0.25)');
  shGrad.addColorStop(1, 'rgba(255, 158, 168, 0)');
  shg.fillStyle = shGrad;
  shg.fillRect(0, 0, 128, 128);
  const shTex = new THREE.CanvasTexture(shCanvas);
  const sunriseHaloMat = new THREE.MeshBasicMaterial({
    map: shTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const sunriseHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 7.5), sunriseHaloMat);
  sunriseGroup.add(sunriseHaloMesh);
  scene.add(sunriseGroup);

  // 6) 随时辰渐变的天空穹顶（天顶蓝/夜空到地平线晨曦/晚霞自然过渡，消除单色粉黄感）
  const skyDomeMat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(0x7cb8f0) },
      uHorizon: { value: new THREE.Color(0xfbe0d0) },
    },
    vertexShader: `
      varying float vH;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vH = normalize(wp.xyz).y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      varying float vH;
      void main() {
        float h = clamp(vH, 0.0, 1.0);
        float t = pow(max(h, 0.0001), 0.58);
        gl_FragColor = vec4(mix(uHorizon, uZenith, t), 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(85, 24, 16), skyDomeMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  return {
    nightLights,
    fireflyPoints,
    fireflyMat,
    fireflyBase,
    mistGroup,
    mistMat,
    mistData,
    cloudGroup,
    cloudMat,
    cloudData,
    leafPoints,
    leafMat,
    leafData,
    nightSkyGroup,
    starMat,
    moonMat,
    sunriseGroup,
    sunriseDiscMat,
    sunriseHaloMesh,
    sunriseHaloMat,
    skyDomeMat,
  };
}
