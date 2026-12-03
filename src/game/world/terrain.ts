import * as THREE from 'three';
import {
  createBrickBankTexture,
  createGrassTexture,
  createMoatTexture,
  createRiverbedTexture,
  createShoreEarthTexture,
  createWaterNormalTexture,
} from '../textures';
import {
  WATER_Y,
  hillH,
  moatChannelR,
  moatInnerR,
  moatOuterR,
} from './contract';
import { mat, rnd } from './shared';
import type { LotusAnim, WorldBuildContext } from './types';

export function buildTerrainAndMoat(ctx: WorldBuildContext): {
  waterMesh: THREE.Mesh;
  moatTex: THREE.CanvasTexture;
  waterNormalTex: THREE.DataTexture;
  lotusList: LotusAnim[];
} {
  const { scene, anisotropy, waterUniforms } = ctx;

  /* ================= 1. 地形草地与护城河 ================= */
  const grassTex = createGrassTexture(anisotropy);
  const shoreEarthTex = createShoreEarthTexture(anisotropy);

  {
    const radii = [
      0, 12, 15, 16.5, 18.2, 19.2, 19.8, 20.3, 20.7, 21.1, 21.5, 21.9, 22.3, 22.8, 23.6, 24.8, 26.4,
      28.4, 30.8, 33.6, 37.0, 41.0, 45.5, 50.5, 56.0,
    ];
    const RINGS = radii.length - 1;
    const SEGS = 128;
    const verts: number[] = [];
    const uvs: number[] = [];
    const cols: number[] = [];
    const idx: number[] = [];
    const cMeadow = new THREE.Color(0xf2faec);
    const cMoss = new THREE.Color(0xd1ebc0);
    const cPath = new THREE.Color(0xd5cbb4);
    const cHill = new THREE.Color(0xbce0ae);
    const tmp = new THREE.Color();

    for (let i = 0; i <= RINGS; i++) {
      const rad = radii[i];
      for (let j = 0; j <= SEGS; j++) {
        const th = (j / SEGS) * Math.PI * 2;
        const x = Math.cos(th) * rad;
        const z = Math.sin(th) * rad;
        const y = hillH(x, z);
        verts.push(x, y, z);
        uvs.push(x / 8, z / 8);
        const mossWave = 0.5 + 0.5 * Math.sin(x * 0.24) * Math.cos(z * 0.24);
        const onPath = rad > 21.0 && rad < 40 && Math.min(Math.abs(x), Math.abs(z)) < 0.92;
        tmp.copy(cMeadow).lerp(cMoss, mossWave * 0.45);
        if (rad > 21.6) tmp.lerp(cHill, THREE.MathUtils.smoothstep(rad, 21.6, 49.5) * 0.52);
        if (onPath) {
          const edge =
            1 - THREE.MathUtils.smoothstep(Math.min(Math.abs(x), Math.abs(z)), 0.42, 0.92);
          tmp.lerp(cPath, edge * 0.82);
        }
        cols.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (let i = 0; i < RINGS; i++) {
      for (let j = 0; j < SEGS; j++) {
        const a = i * (SEGS + 1) + j;
        const b = a + SEGS + 1;
        const c = a + 1;
        const d = b + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const meadowMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 0.96,
    });
    meadowMat.onBeforeCompile = (shader) => {
      shader.uniforms.uEarthMap = { value: shoreEarthTex };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMeadowWorldPos;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvMeadowWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform sampler2D uEarthMap;\nvarying vec3 vMeadowWorldPos;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float mRad = length(vMeadowWorldPos.xz);
          float mTh = atan(vMeadowWorldPos.z, vMeadowWorldPos.x);
          float mOuterEdge = 20.42 + 0.62 * sin(4.0 * mTh + 0.7) + 0.34 * sin(8.0 * mTh + 2.1);
          float mNoise = 0.09 * sin(mTh * 11.0 + 0.5) + 0.06 * cos(mTh * 19.0 - 1.1) + 0.03 * sin(vMeadowWorldPos.x * 2.3 + vMeadowWorldPos.z * 1.9);
          float mDist = mRad - mOuterEdge;
          float mGrassMask = smoothstep(0.44, 0.88, mDist + mNoise);
          vec4 mEarth = texture2D(uEarthMap, vMeadowWorldPos.xz * 0.36);
          vec3 mSoftEarth = mix(mEarth.rgb, vec3(0.46, 0.44, 0.36), 0.48);
          float mWet = 1.0 - smoothstep(0.24, 0.56, mDist + mNoise * 0.3);
          mSoftEarth *= mix(1.0, 0.82, mWet);
          diffuseColor.rgb = mix(mSoftEarth, diffuseColor.rgb, mGrassMask);
          `,
        );
    };
    const meadow = new THREE.Mesh(g, meadowMat);
    meadow.receiveShadow = true;
    scene.add(meadow);
  }

  // 凹槽式天然卵石河床 + 水底阳光焦散光斑
  {
    const riverbedTex = createRiverbedTexture(anisotropy);
    riverbedTex.repeat.set(8, 1.35);
    const RAD = 14;
    const ANG = 160;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= RAD; i++) {
      const u = i / RAD;
      const bedY = -0.80 - 0.32 * Math.sin(u * Math.PI);
      for (let j = 0; j <= ANG; j++) {
        const th = (j / ANG) * Math.PI * 2;
        const r = THREE.MathUtils.lerp(moatInnerR(th) + 0.18, moatOuterR(th) + 0.34, u);
        pos.push(Math.cos(th) * r, bedY, Math.sin(th) * r);
        uvs.push((j / ANG) * 6, u);
      }
    }
    for (let i = 0; i < RAD; i++) {
      for (let j = 0; j < ANG; j++) {
        const a = i * (ANG + 1) + j;
        const b = a + ANG + 1;
        const c = a + 1;
        const d = b + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const bedGeo = new THREE.BufferGeometry();
    bedGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    bedGeo.setIndex(idx);
    bedGeo.computeVertexNormals();
    const bedMat = new THREE.MeshStandardMaterial({ map: riverbedTex, roughness: 0.92 });
    bedMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vBedUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBedUv = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uTime;\nvarying vec2 vBedUv;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float bAng = vBedUv.x * 1.04719755;
          float c1 = sin(bAng * 32.0 - uTime * 2.1 + sin(vBedUv.y * 16.0) * 1.5);
          float c2 = cos(bAng * 46.0 - uTime * 2.7 - sin(vBedUv.y * 22.0 + uTime * 1.3) * 1.6);
          float c3 = sin((bAng * 22.0 + vBedUv.y * 18.0) - uTime * 1.6);
          float caustic = pow(max(0.0001, clamp(1.0 - abs(c1 + c2 * 0.8 + c3 * 0.5) * 0.48, 0.0, 1.0)), 3.2);
          diffuseColor.rgb += vec3(0.14, 0.22, 0.18) * caustic * (0.42 + 0.58 * sin(vBedUv.y * 3.14159265));
          `,
        );
    };
    const bed = new THREE.Mesh(bedGeo, bedMat);
    bed.receiveShadow = false;
    scene.add(bed);
  }

  const moatTex = createMoatTexture(anisotropy);
  const waterNormalTex = createWaterNormalTexture(anisotropy);
  waterNormalTex.repeat.set(7, 2.8);
  const waterMesh = (() => {
    const RAD = 10;
    const ANG = 96;
    const pos: number[] = [];
    const uvs: number[] = [];
    const cols: number[] = [];
    const idx: number[] = [];
    const cEdge = new THREE.Color(0xc2f6ed);
    const cDeep = new THREE.Color(0x45afc2);
    const tmp = new THREE.Color();

    for (let i = 0; i <= RAD; i++) {
      const u = i / RAD;
      tmp.copy(cEdge).lerp(cDeep, Math.sin(u * Math.PI));
      for (let j = 0; j <= ANG; j++) {
        const th = (j / ANG) * Math.PI * 2;
        const r = THREE.MathUtils.lerp(moatInnerR(th) + 0.14, moatOuterR(th) + 0.42, u);
        pos.push(Math.cos(th) * r, WATER_Y, Math.sin(th) * r);
        uvs.push((j / ANG) * 6, u);
        cols.push(tmp.r, tmp.g, tmp.b);
      }
    }
    for (let i = 0; i < RAD; i++) {
      for (let j = 0; j < ANG; j++) {
        const a = i * (ANG + 1) + j;
        const b = a + ANG + 1;
        const c = a + 1;
        const d = b + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: moatTex,
      normalMap: waterNormalTex,
      normalScale: new THREE.Vector2(0.28, 0.28),
      vertexColors: true,
      roughness: 0.26,
      metalness: 0.06,
      envMapIntensity: 0.32,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterUniforms.uTime;
      shader.uniforms.uWaveAmp = waterUniforms.uWaveAmp;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uWaveAmp;
          varying vec2 vMoatUv;
          varying vec3 vWaterWorldPos;
          varying vec3 vRadView;
          varying vec3 vTanView;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vMoatUv = uv;
          float angW = atan(transformed.z, transformed.x);
          float envW = sin(clamp(uv.y, 0.0, 1.0) * 3.14159265);
          transformed.y += envW * uWaveAmp * (
            sin(angW * 10.0 - uTime * 1.9) * 0.009 +
            sin(angW * 18.0 - uTime * 2.6 + uv.y * 5.0) * 0.005 +
            cos(transformed.x * 0.55 + transformed.z * 0.45 - uTime * 1.4) * 0.003
          );
          vec3 wPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vWaterWorldPos = wPos;
          vec3 rDir = normalize(vec3(wPos.x, 0.0, wPos.z));
          vec3 tDir = vec3(-rDir.z, 0.0, rDir.x);
          vRadView = (viewMatrix * vec4(rDir, 0.0)).xyz;
          vTanView = (viewMatrix * vec4(tDir, 0.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          varying vec2 vMoatUv;
          varying vec3 vWaterWorldPos;
          varying vec3 vRadView;
          varying vec3 vTanView;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          float wAng = vMoatUv.x * 1.04719755;
          float wAcross = vMoatUv.y;
          float w1 = sin(wAng * 18.0 - uTime * 2.4 + sin(wAcross * 9.42477) * 1.5);
          float w2 = cos(wAng * 31.0 - uTime * 3.3 - wAcross * 18.84955);
          float w3 = sin(wAng * 39.0 - uTime * 3.2 + wAcross * 20.0);
          float wCross = cos(wAcross * 18.0 + uTime * 1.7 + wAng * 7.0);
          normal = normalize(
            normal +
            vTanView * (w1 * 0.075 + w2 * 0.055 + w3 * 0.025) +
            vRadView * (wCross * 0.05 + w2 * 0.035)
          );`,
        )
        .replace(
          '#include <clearcoat_normal_fragment_maps>',
          `#include <clearcoat_normal_fragment_maps>
          #ifdef USE_CLEARCOAT
            clearcoatNormal = normal;
          #endif`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float cAng = vMoatUv.x * 1.04719755;
          float cAcross = vMoatUv.y;
          float shoreDist = min(cAcross, 1.0 - cAcross);

          // 浅岸边缘自然羽化融入湿润泥沙，河心保持通透以便清晰看到水下锦鲤
          float centerDepth = sin(clamp(cAcross, 0.0, 1.0) * 3.14159265);
          float shoreFeather = smoothstep(0.0, 0.042, shoreDist);
          diffuseColor.a = mix(0.24, 0.54, pow(max(centerDepth, 0.0001), 0.72)) * shoreFeather;

          // 顺流蜿蜒流动的水流丝带
          float s1 = sin(cAng * 14.0 - uTime * 1.9 + sin(cAcross * 9.42477) * 1.5);
          float s2 = sin(cAng * 24.0 - uTime * 2.5 - cAcross * 15.70796 + cos(cAng * 6.0) * 1.1);
          float s3 = cos(cAng * 32.0 - uTime * 3.1 + sin(cAcross * 12.56637) * 1.2);
          float ribbon = smoothstep(0.54, 0.96, 0.45 * s1 + 0.35 * s2 + 0.25 * s3);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.95, 0.96), ribbon * 0.20 * centerDepth);

          // 偶尔随日光与波峰摇曳出现的波光粼粼
          float sunBurst = smoothstep(0.18, 0.82, 0.5 + 0.5 * sin(uTime * 0.55 + sin(cAng * 3.0) * 1.6))
                         * smoothstep(0.05, 0.75, 0.5 + 0.5 * cos(cAng * 5.0 - uTime * 0.42 + cAcross * 2.5));
          float glintA = sin(cAng * 28.0 - uTime * 2.8 + cAcross * 18.0);
          float glintB = cos(cAng * 37.0 - uTime * 3.5 - cAcross * 23.0);
          float glint = pow(max(0.0001, clamp(glintA * glintB, 0.0, 1.0)), 6.0);
          diffuseColor.rgb += vec3(0.92, 0.98, 0.90) * glint * sunBurst * 0.58 * centerDepth;

          // 极轻菲涅尔天光过渡（不遮挡水底与游鱼）
          vec3 viewDirW = normalize(cameraPosition - vWaterWorldPos);
          float fresnel = pow(max(0.0001, 1.0 - clamp(abs(viewDirW.y), 0.0, 1.0)), 3.2);
          float waveMod = 0.72 + 0.28 * s1;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.93, 0.95), fresnel * 0.11 * waveMod);

          // 浅水拍岸微沫（略退入水面内侧，避免死白边缘）
          float shoreWave = 0.010 * sin(cAng * 24.0 + uTime * 2.1) + 0.005 * cos(cAng * 36.0 - uTime * 2.7);
          float innerLap = smoothstep(0.018, 0.044 + shoreWave, shoreDist) * (1.0 - smoothstep(0.044 + shoreWave, 0.095 + shoreWave, shoreDist));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.97, 0.98), innerLap * 0.28);
          diffuseColor.a = max(diffuseColor.a, innerLap * 0.36);

          // 四座石桥墩旁顺流扩散的绕流涟漪
          float pierProx = pow(max(0.0001, cos(4.0 * cAng)), 12.0);
          float pierBand = 1.0 - smoothstep(0.04, 0.28, shoreDist);
          float pierRipple = 0.5 + 0.5 * sin(abs(sin(4.0 * cAng)) * 42.0 - uTime * 4.5);
          float pierWake = pierProx * pierBand * smoothstep(0.45, 0.95, pierRipple);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.99, 1.0), pierWake * 0.55);`,
        );
    };
    const m = new THREE.Mesh(g, waterMat);
    m.receiveShadow = true;
    m.renderOrder = 1;
    scene.add(m);
    m.userData.basePos = Float32Array.from(pos);
    return m;
  })();

  const lotusList: LotusAnim[] = [];
  {
    const rockGeo = new THREE.DodecahedronGeometry(0.22, 1);
    const rockMats = [mat(0x7c8589, 0.88), mat(0x90979a, 0.85), mat(0x6c7a72, 0.9)];
    // 河岸鹅卵石沿外岸草坡与内岸青砖石阶自然散布，不悬浮入水
    for (let i = 0; i < 104; i++) {
      const th = Math.random() * Math.PI * 2;
      const isInnerDeck = i % 3 === 0;
      const r = isInnerDeck
        ? moatInnerR(th) - rnd(0.32, 1.15)
        : moatOuterR(th) + rnd(0.54, 1.32);
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      if (Math.min(Math.abs(x), Math.abs(z)) < 1.85) continue;
      if (isInnerDeck && Math.max(Math.abs(x), Math.abs(z)) < 10.05) continue;
      const rock = new THREE.Mesh(rockGeo, rockMats[i % 3]);
      const sc = rnd(0.56, 1.2);
      rock.scale.set(sc * rnd(0.85, 1.2), sc * rnd(0.4, 0.6), sc * rnd(0.85, 1.2));
      const baseY = isInnerDeck ? -0.644 : hillH(x, z) - 0.055;
      rock.position.set(x, baseY, z);
      rock.rotation.set(rnd(-0.14, 0.14), rnd(0, 6), rnd(-0.14, 0.14));
      rock.receiveShadow = true;
      scene.add(rock);
    }

    const padGeo = new THREE.CircleGeometry(0.21, 18, 0.22, Math.PI * 2 - 0.44);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x4b934c,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    const lotusPetalGeo = new THREE.ConeGeometry(0.048, 0.125, 5);
    const lotusMats = [mat(0xffadc4, 0.5), mat(0xfff5f8, 0.5)];
    const lotusCoreMat = mat(0xf5cb42, 0.5);

    for (let i = 0; i < 34; i++) {
      const th = Math.random() * Math.PI * 2;
      const sideSign = i % 2 === 0 ? 1 : -1;
      const r = moatChannelR(th, sideSign * rnd(1.0, 1.75), 0.85);
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      if (Math.min(Math.abs(x), Math.abs(z)) < 1.45) continue;
      const grp = new THREE.Group();
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = rnd(0, 6);
      pad.scale.setScalar(rnd(0.75, 1.2));
      pad.receiveShadow = true;
      grp.add(pad);
      if (i % 3 === 0) {
        const fl = new THREE.Group();
        const pm = lotusMats[i % 2];
        for (let k = 0; k < 7; k++) {
          const pa = (k / 7) * Math.PI * 2;
          const pt = new THREE.Mesh(lotusPetalGeo, pm);
          pt.position.set(Math.cos(pa) * 0.052, 0.036, Math.sin(pa) * 0.052);
          pt.rotation.set(Math.sin(pa) * 0.55, 0, -Math.cos(pa) * 0.55);
          fl.add(pt);
        }
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), lotusCoreMat);
        core.position.y = 0.04;
        fl.add(core);
        grp.add(fl);
      }
      grp.position.set(x, WATER_Y + 0.008, z);
      scene.add(grp);
      lotusList.push({ g: grp, phase: rnd(0, 6) });
    }
  }

  // 石拱桥（匹配缩小 15% 后的护城河跨度）
  {
    const stoneMat = mat(0xa0acb0, 0.78);
    const stoneDark = mat(0x7c888d, 0.82);
    const capGold = mat(0xd4b678, 0.55);
    const bridge = new THREE.Group();
    const NS = 15;
    const LEN = 7.6;
    const H = 0.88;
    const GY = -0.64;
    const HT = 0.09;

    for (let i = 0; i < NS; i++) {
      const um = (i + 0.5) / NS;
      const x = (um - 0.5) * LEN;
      const y = GY + HT + H * Math.sin(Math.PI * um);
      const slope = ((H * Math.PI) / LEN) * Math.cos(Math.PI * um);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(LEN / NS + 0.08, 0.18, 1.92), stoneMat);
      seg.position.set(x, y, 0);
      seg.rotation.z = Math.atan(slope);
      seg.castShadow = true;
      seg.receiveShadow = true;
      bridge.add(seg);
      for (const sz of [-1, 1]) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(LEN / NS + 0.08, 0.2, 0.07),
          stoneDark,
        );
        panel.position.set(x, y + 0.14, 0.9 * sz);
        panel.rotation.z = Math.atan(slope);
        bridge.add(panel);
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(LEN / NS + 0.08, 0.08, 0.11),
          stoneDark,
        );
        rail.position.set(x, y + 0.28, 0.9 * sz);
        rail.rotation.z = Math.atan(slope);
        bridge.add(rail);
        if (i % 2 === 0) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.12), stoneDark);
          post.position.set(x, y + 0.18, 0.9 * sz);
          post.rotation.z = Math.atan(slope);
          bridge.add(post);
          const bud = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), capGold);
          bud.position.set(x, y + 0.39, 0.9 * sz);
          bridge.add(bud);
        }
      }
    }
    for (const ex of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 1.98), stoneDark);
      pier.position.set(ex * (LEN / 2 - 0.3), GY - 0.24, 0);
      bridge.add(pier);
      for (const sz of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.2), stoneDark);
        cap.position.set(ex * (LEN / 2), GY + 0.3, 0.94 * sz);
        cap.castShadow = true;
        bridge.add(cap);
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), capGold);
        finial.position.set(ex * (LEN / 2), GY + 0.65, 0.94 * sz);
        bridge.add(finial);
      }
    }
    for (let q = 0; q < 4; q++) {
      const b = bridge.clone();
      b.rotation.y = (q * Math.PI) / 2;
      const a = (q * Math.PI) / 2;
      b.position.set(Math.cos(a) * 18.4, 0, Math.sin(a) * 18.4);
      scene.add(b);
    }
  }

  // 内岸青砖步道 + 石质路缘压顶 + 阶梯式青石驳岸护坡（带涉水湿石暗化）
  {
    const bankTex = createBrickBankTexture(anisotropy);
    const SEGS = 128;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= SEGS; j++) {
      const th = (j / SEGS) * Math.PI * 2;
      const c = Math.cos(th);
      const s = Math.sin(th);
      const rIn = 8.2;
      const rOut = moatInnerR(th) - 0.08;
      pos.push(c * rIn, -0.63, s * rIn, c * rOut, -0.63, s * rOut);
      uvs.push(c * rIn / 32 + 0.5, s * rIn / 32 + 0.5, c * rOut / 32 + 0.5, s * rOut / 32 + 0.5);
    }
    for (let j = 0; j < SEGS; j++) {
      const a = j * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    bg.setIndex(idx);
    bg.computeVertexNormals();
    const bank = new THREE.Mesh(
      bg,
      new THREE.MeshStandardMaterial({ map: bankTex, roughness: 0.88 }),
    );
    bank.receiveShadow = true;
    scene.add(bank);

    // 青砖外沿厚实条石路缘压顶
    const curbPos: number[] = [];
    const curbUvs: number[] = [];
    const curbIdx: number[] = [];
    for (let j = 0; j <= SEGS; j++) {
      const th = (j / SEGS) * Math.PI * 2;
      const c = Math.cos(th);
      const s = Math.sin(th);
      const r0 = moatInnerR(th) - 0.14;
      const r1 = moatInnerR(th) + 0.02;
      const r2 = moatInnerR(th) + 0.04;
      curbPos.push(
        c * r0, -0.616, s * r0,
        c * r1, -0.616, s * r1,
        c * r2, -0.642, s * r2,
      );
      curbUvs.push((j / SEGS) * 24, 0, (j / SEGS) * 24, 0.7, (j / SEGS) * 24, 1);
    }
    for (let j = 0; j < SEGS; j++) {
      for (let k = 0; k < 2; k++) {
        const a = j * 3 + k;
        const b = a + 1;
        const c = a + 3;
        const d = b + 3;
        curbIdx.push(a, c, b, b, c, d);
      }
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
    cg.setIndex(curbIdx);
    cg.computeVertexNormals();
    const innerCurb = new THREE.Mesh(
      cg,
      new THREE.MeshStandardMaterial({ map: bankTex, color: 0xdfe5e8, roughness: 0.84 }),
    );
    innerCurb.receiveShadow = true;
    scene.add(innerCurb);

    // 青石斜坡砌筑驳岸（从条石路缘外斜入水底，靠水线呈深润青苔湿石色）
    const REV_RINGS = 4;
    const REV_ANG = 160;
    const sPos: number[] = [];
    const sUvs: number[] = [];
    const sCols: number[] = [];
    const sIdx: number[] = [];
    const cDryStone = new THREE.Color(0xcfd7db);
    const cWetStone = new THREE.Color(0x637375);
    const sTmp = new THREE.Color();
    for (let i = 0; i <= REV_RINGS; i++) {
      const u = i / REV_RINGS;
      const wetT = THREE.MathUtils.smoothstep(u, 0.25, 0.75);
      sTmp.copy(cDryStone).lerp(cWetStone, wetT);
      for (let j = 0; j <= REV_ANG; j++) {
        const th = (j / REV_ANG) * Math.PI * 2;
        const c = Math.cos(th);
        const s = Math.sin(th);
        const dr = THREE.MathUtils.lerp(-0.02, 0.44, u);
        const y = THREE.MathUtils.lerp(-0.634, -0.88, Math.pow(u, 1.15));
        const r = moatInnerR(th) + dr;
        sPos.push(c * r, y, s * r);
        sUvs.push((j / REV_ANG) * 20, u * 1.4);
        sCols.push(sTmp.r, sTmp.g, sTmp.b);
      }
    }
    for (let i = 0; i < REV_RINGS; i++) {
      for (let j = 0; j < REV_ANG; j++) {
        const a = i * (REV_ANG + 1) + j;
        const b = a + REV_ANG + 1;
        const c = a + 1;
        const d = b + 1;
        sIdx.push(a, c, b, b, c, d);
      }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(sCols, 3));
    sg.setIndex(sIdx);
    sg.computeVertexNormals();
    const innerStoneBank = new THREE.Mesh(
      sg,
      new THREE.MeshStandardMaterial({
        map: bankTex,
        vertexColors: true,
        roughness: 0.85,
      }),
    );
    innerStoneBank.receiveShadow = true;
    scene.add(innerStoneBank);
  }

  return { waterMesh, moatTex, waterNormalTex, lotusList };
}
