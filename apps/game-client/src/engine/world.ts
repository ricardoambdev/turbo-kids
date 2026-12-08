import * as THREE from "three";
import {
  QUALITY_SETTINGS,
  type GraphicsQuality,
  type TrackData,
  type TrackTheme,
} from "@turbo-kids/shared";

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function roadTexture(roadColor: number): THREE.CanvasTexture {
  const base = new THREE.Color(roadColor).getStyle();
  const texture = makeCanvasTexture(128, 256, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 900; i++) {
      const alpha = 0.12 + Math.random() * 0.14;
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.fillRect(Math.random() * 128, Math.random() * 256, 2, 2);
    }
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = `rgba(0,0,0,${(0.08 + Math.random() * 0.12).toFixed(2)})`;
      ctx.fillRect(Math.random() * 128, Math.random() * 256, 3, 3);
    }
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(5, 0, 4, 256);
    ctx.fillRect(119, 0, 4, 256);
    ctx.fillStyle = "rgba(255,231,120,0.9)";
    for (let y = 0; y < 256; y += 64) ctx.fillRect(61, y, 6, 34);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function checkerTexture(rows = 4, cols = 12): THREE.CanvasTexture {
  const texture = makeCanvasTexture(256, 64, (ctx) => {
    const cellW = 256 / cols;
    const cellH = 64 / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#f7f7f7" : "#17171c";
        ctx.fillRect(x * cellW, y * cellH, cellW, cellH);
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function boostTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, 256, (ctx) => {
    ctx.clearRect(0, 0, 128, 256);
    ctx.fillStyle = "rgba(0,245,212,0.22)";
    ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = "rgba(180,255,246,0.95)";
    ctx.lineWidth = 16;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const y = 60 + i * 70;
      ctx.beginPath();
      ctx.moveTo(26, y + 34);
      ctx.lineTo(64, y);
      ctx.lineTo(102, y + 34);
      ctx.stroke();
    }
  });
}

export class TrackWorld {
  scene = new THREE.Scene();
  sun: THREE.DirectionalLight;
  readonly track: TrackData;
  readonly theme: TrackTheme;
  coinMeshes = new Map<number, THREE.Object3D>();
  boxMeshes = new Map<number, THREE.Object3D>();
  padMeshes = new Map<number, THREE.Mesh>();
  private clouds: THREE.Group[] = [];
  private balloons: THREE.Group[] = [];
  private elapsed = 0;
  private quality: GraphicsQuality;

  constructor(track: TrackData, quality: GraphicsQuality = "media") {
    this.track = track;
    this.theme = track.info.theme;
    this.quality = quality;
    this.scene.fog = new THREE.Fog(this.theme.fog, 190, 480);

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(460, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color(this.theme.skyTop) },
          bottomColor: { value: new THREE.Color(this.theme.skyBottom) },
          offset: { value: 30 },
          exponent: { value: 0.7 },
        },
        vertexShader: `
          varying vec3 vWorldPosition;
          void main() {
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            vWorldPosition = worldPosition.xyz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 bottomColor;
          uniform float offset;
          uniform float exponent;
          varying vec3 vWorldPosition;
          void main() {
            float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
            gl_FragColor = vec4(mix(bottomColor, topColor, pow(max(h, 0.0), exponent)), 1.0);
          }
        `,
      }),
    );
    this.scene.add(sky);

    if (this.theme.stars) this.buildStars();

    const hemi = new THREE.HemisphereLight(0xd9f2ff, this.theme.groundDark, 1.15);
    this.scene.add(hemi);

    this.sun = new THREE.DirectionalLight(0xfff3d6, 2.1);
    this.sun.position.set(90, 140, 70);
    this.sun.castShadow = quality === "alta";
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -220;
    this.sun.shadow.camera.right = 220;
    this.sun.shadow.camera.top = 220;
    this.sun.shadow.camera.bottom = -220;
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 500;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.buildGround();
    this.buildTrack();
    this.buildStartArea();
    this.buildScenery();
    this.buildCoins();
    this.buildItemBoxes();
    this.buildBoostPads();
  }

  private buildStars(): void {
    const geometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const colors: number[] = [];
    for (let i = 0; i < 900; i++) {
      const radius = 380 + Math.random() * 60;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions.push(
        Math.sin(phi) * Math.cos(theta) * radius,
        Math.abs(Math.cos(phi)) * radius * 0.8 + 20,
        Math.sin(phi) * Math.sin(theta) * radius,
      );
      const color = new THREE.Color().setHSL(0.55 + Math.random() * 0.25, 0.4, 0.75 + Math.random() * 0.25);
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const stars = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ size: 1.7, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    stars.name = "stars";
    this.scene.add(stars);
  }

  setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    this.sun.castShadow = quality === "alta";
  }

  private buildGround(): void {
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(420, 72),
      new THREE.MeshStandardMaterial({ color: this.theme.ground, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.55;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const outer = new THREE.Mesh(
      new THREE.RingGeometry(200, 400, 72),
      new THREE.MeshStandardMaterial({ color: this.theme.groundDark, roughness: 1 }),
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.5;
    this.scene.add(outer);

    // Manchas no terreno para dar variação visual.
    const rng = mulberry32(42);
    const patchColor = new THREE.Color(this.theme.ground).offsetHSL(0, 0, 0.06);
    const patchMat = new THREE.MeshStandardMaterial({ color: patchColor, roughness: 1 });
    for (let i = 0; i < 40; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 220 + rng() * 150;
      const patch = new THREE.Mesh(new THREE.CircleGeometry(5 + rng() * 14, 12), patchMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(Math.cos(angle) * radius, -0.48, Math.sin(angle) * radius);
      this.scene.add(patch);
    }
  }

  private buildTrack(): void {
    const road = roadTexture(this.theme.road);
    road.repeat.set(1, 1);

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const samples = this.track.samples;
    const count = samples.length;

    for (let i = 0; i <= count; i++) {
      const sample = samples[i % count];
      const v = (i === count ? this.track.length : sample.s) / 10;
      const half = sample.width / 2;
      positions.push(
        sample.x + sample.normalX * half, 0.02, sample.z + sample.normalZ * half,
        sample.x - sample.normalX * half, 0.02, sample.z - sample.normalZ * half,
      );
      uvs.push(1, v, 0, v);
      if (i < count) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ map: road, roughness: 0.92, metalness: 0.02 }),
    );
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // Zebras (curbs) nas duas bordas.
    for (const side of [1, -1]) {
      const verts: number[] = [];
      const colors: number[] = [];
      const red = new THREE.Color(this.theme.curbA);
      const white = new THREE.Color(this.theme.curbB);
      for (let i = 0; i < count; i++) {
        const a = samples[i];
        const b = samples[(i + 1) % count];
        const inner = a.width / 2;
        const outer = inner + 1.15;
        const ax1 = a.x + a.normalX * inner * side, az1 = a.z + a.normalZ * inner * side;
        const ax2 = a.x + a.normalX * outer * side, az2 = a.z + a.normalZ * outer * side;
        const bx1 = b.x + b.normalX * inner * side, bz1 = b.z + b.normalZ * inner * side;
        const bx2 = b.x + b.normalX * outer * side, bz2 = b.z + b.normalZ * outer * side;
        verts.push(ax1, 0.03, az1, ax2, 0.03, az2, bx1, 0.03, bz1, bx1, 0.03, bz1, ax2, 0.03, az2, bx2, 0.03, bz2);
        const color = Math.floor(i / 5) % 2 === 0 ? red : white;
        for (let k = 0; k < 6; k++) colors.push(color.r, color.g, color.b);
      }
      const curbGeo = new THREE.BufferGeometry();
      curbGeo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
      curbGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      curbGeo.computeVertexNormals();
      const curb = new THREE.Mesh(
        curbGeo,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
      );
      curb.receiveShadow = true;
      this.scene.add(curb);
    }

    // Postes de sinalização ao redor da pista.
    const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 1.2, 6);
    const postMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    const posts = new THREE.InstancedMesh(postGeo, postMat, Math.ceil(count / 9) * 2);
    posts.castShadow = false;
    const matrix = new THREE.Matrix4();
    const colorA = new THREE.Color(this.theme.curbA);
    const colorB = new THREE.Color(this.theme.curbB);
    let idx = 0;
    for (let i = 0; i < count; i += 9) {
      const sample = samples[i];
      for (const side of [1, -1]) {
        const offset = sample.width / 2 + 2.2;
        matrix.makeTranslation(
          sample.x + sample.normalX * offset * side,
          0.05,
          sample.z + sample.normalZ * offset * side,
        );
        posts.setMatrixAt(idx, matrix);
        posts.setColorAt(idx, Math.floor(i / 9) % 2 === 0 ? colorA : colorB);
        idx++;
      }
    }
    posts.count = idx;
    posts.instanceMatrix.needsUpdate = true;
    if (posts.instanceColor) posts.instanceColor.needsUpdate = true;
    this.scene.add(posts);
  }

  private buildStartArea(): void {
    const start = this.track.samples[0];

    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(start.width, 4.5),
      new THREE.MeshStandardMaterial({ map: checkerTexture(3, 12), roughness: 0.7 }),
    );
    line.rotation.order = "YXZ";
    line.rotation.y = start.heading;
    line.rotation.x = -Math.PI / 2;
    line.position.set(start.x, 0.07, start.z);
    this.scene.add(line);

    // Grid de largada (marcas discretas no chão).
    const slotMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24 });
    for (const slot of this.track.gridSlots(12)) {
      const marker = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.8), slotMaterial);
      marker.rotation.order = "YXZ";
      marker.rotation.y = slot.heading;
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(slot.x, 0.065, slot.z);
      this.scene.add(marker);
    }

    // Portal de largada, um pouco à frente da linha para não cobrir a câmera.
    const gate = new THREE.Group();
    const gateForward = 16;
    gate.position.set(start.x + start.tangentX * gateForward, 0, start.z + start.tangentZ * gateForward);
    gate.rotation.y = start.heading;

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf4f6fb, roughness: 0.5 });
    const accentMat = new THREE.MeshStandardMaterial({ color: this.theme.accent, roughness: 0.5 });
    for (const side of [-1, 1]) {
      const x = side * (start.width / 2 + 2.6);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 11.5, 1.3), pillarMat);
      pillar.position.set(x, 5.75, 0);
      pillar.castShadow = true;
      gate.add(pillar);
      const ring = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 1.7), accentMat);
      ring.position.set(x, 2, 0);
      gate.add(ring);
    }

    const bannerTexture = makeCanvasTexture(1024, 192, (ctx) => {
      const gradient = ctx.createLinearGradient(0, 0, 1024, 0);
      gradient.addColorStop(0, new THREE.Color(this.theme.curbA).getStyle());
      gradient.addColorStop(0.5, new THREE.Color(this.theme.accent).getStyle());
      gradient.addColorStop(1, new THREE.Color(this.theme.curbB).getStyle());
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 1024, 192);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(0, 148, 1024, 44);
      ctx.font = "900 104px 'Arial Black', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 10;
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.strokeText("TURBO KIDS", 512, 92);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("TURBO KIDS", 512, 92);
    });
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(start.width + 5.2, 2.3, 0.5),
      [
        new THREE.MeshStandardMaterial({ color: 0xffffff }),
        new THREE.MeshStandardMaterial({ color: 0xffffff }),
        new THREE.MeshStandardMaterial({ color: 0xffffff }),
        new THREE.MeshStandardMaterial({ color: 0xffffff }),
        new THREE.MeshStandardMaterial({ map: bannerTexture, roughness: 0.6 }),
        new THREE.MeshStandardMaterial({ map: bannerTexture, roughness: 0.6 }),
      ],
    );
    banner.position.set(0, 11.2, 0);
    banner.castShadow = true;
    gate.add(banner);
    this.scene.add(gate);

    // Arquibancadas distantes, para não cobrir a visão da pista.
    // Arquibancadas foram substituídas por cenário aberto para não cobrir a pista.
    // (mantido o método para uso futuro em pistas com área externa dedicada)
  }

  private buildGrandstand(sampleIndex: number, side: number, color: number): void {
    const samples = this.track.samples;
    const sample = samples[sampleIndex % samples.length];
    const group = new THREE.Group();
    group.position.set(
      sample.x + sample.normalX * side * (sample.width / 2 + 78),
      0,
      sample.z + sample.normalZ * side * (sample.width / 2 + 78),
    );
    group.rotation.y = sample.heading;
    group.scale.setScalar(0.6);

    const stepMat = new THREE.MeshStandardMaterial({ color: 0xf0f4ff, roughness: 0.8 });
    const seatMat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
    const rng = mulberry32(sampleIndex * 77 + 13);
    const crowdGeo = new THREE.SphereGeometry(0.32, 6, 5);
    const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, 4 * 22);
    const matrix = new THREE.Matrix4();
    const palette = [0xff4d6d, 0xffd23f, 0x2ec4b6, 0x4361ee, 0xff9f1c, 0x9b5de5];
    let crowdIndex = 0;

    for (let tier = 0; tier < 4; tier++) {
      const x = side * (tier * 2.6);
      const y = 0.9 + tier * 1.5;
      const steps = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5 + tier * 1.5, 30), stepMat);
      steps.position.set(x, (1.5 + tier * 1.5) / 2, 0);
      steps.receiveShadow = true;
      group.add(steps);

      const seats = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 28), seatMat);
      seats.position.set(x + side * 0.75, y + 0.2, 0);
      group.add(seats);

      for (let i = 0; i < 22; i++) {
        const px = x + side * 0.2 + (rng() - 0.5) * 0.5;
        const pz = -13 + (i / 21) * 26 + (rng() - 0.5) * 0.8;
        matrix.makeTranslation(px, y + 0.75, pz);
        crowd.setMatrixAt(crowdIndex, matrix);
        crowd.setColorAt(crowdIndex, new THREE.Color(palette[Math.floor(rng() * palette.length)]));
        crowdIndex++;
      }
    }
    crowd.instanceMatrix.needsUpdate = true;
    if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
    group.add(crowd);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 25), seatMat);
    roof.position.set(side * 4, 5.9, 0);
    roof.rotation.z = side * 0.1;
    group.add(roof);

    // Estrutura de apoio do telhado e parede de fundo.
    for (const z of [-13.5, 13.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 7, 6), stepMat);
      pole.position.set(side * 9.4, 3.5, z);
      group.add(pole);
      const innerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 6.4, 6), stepMat);
      innerPole.position.set(side * 0.6, 3.2, z);
      group.add(innerPole);
    }
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 29), stepMat);
    backWall.position.set(side * 10.2, 2.5, 0);
    group.add(backWall);

    this.scene.add(group);
  }

  private buildScenery(): void {
    const rng = mulberry32(1234);
    const treeCount = QUALITY_SETTINGS[this.quality].trees;

    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.7, 4, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5a3b, roughness: 1 });
    const leafGeo = new THREE.ConeGeometry(3.1, 7.5, 7);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeCount * 2);
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const position = new THREE.Vector3();
    let leafIndex = 0;

    for (let i = 0; i < treeCount; i++) {
      // Sempre fora da pista, usando a normal local de uma amostra.
      const sample = this.track.samples[Math.floor(rng() * this.track.samples.length)];
      const extra = sample.width / 2 + 20 + rng() * 75;
      const side = rng() < 0.5 ? 1 : -1;
      const x = sample.x + sample.normalX * extra * side;
      const z = sample.z + sample.normalZ * extra * side;
      const s = 0.7 + rng() * 0.9;
      position.set(x, 2 * s, z);
      scale.set(s, s, s);
      matrix.compose(position, quaternion, scale);
      trunks.setMatrixAt(i, matrix);

      for (let k = 0; k < 2; k++) {
        position.set(x, (4.6 + k * 2.6) * s, z);
        scale.set(s * (1 - k * 0.28), s * (1 - k * 0.22), s * (1 - k * 0.28));
        matrix.compose(position, quaternion, scale);
        leaves.setMatrixAt(leafIndex, matrix);
        const color = new THREE.Color(this.theme.tree).offsetHSL(0, 0, (rng() - 0.5) * 0.12);
        leaves.setColorAt(leafIndex, color);
        leafIndex++;
      }
    }
    trunks.count = treeCount;
    leaves.count = leafIndex;
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    this.scene.add(trunks, leaves);

    // Montanhas ao fundo.
    const mountainMat = new THREE.MeshStandardMaterial({ color: this.theme.mountain, roughness: 1, flatShading: true });
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + 0.2;
      const distance = 350 + rng() * 40;
      const height = 32 + rng() * 42;
      const mountain = new THREE.Mesh(new THREE.ConeGeometry(36 + rng() * 24, height, 5), mountainMat);
      mountain.position.set(Math.cos(angle) * distance, height / 2 - 8, Math.sin(angle) * distance);
      mountain.rotation.y = rng() * Math.PI;
      this.scene.add(mountain);
    }

    // Nuvens.
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      roughness: 1,
      flatShading: true,
    });
    for (let i = 0; i < 13; i++) {
      const cloud = new THREE.Group();
      const parts = 3 + Math.floor(rng() * 3);
      for (let p = 0; p < parts; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(4 + rng() * 4, 8, 6), cloudMat);
        puff.position.set((p - parts / 2) * 5.5, rng() * 2, rng() * 2);
        puff.scale.y = 0.7;
        cloud.add(puff);
      }
      const angle = rng() * Math.PI * 2;
      const distance = 130 + rng() * 170;
      cloud.position.set(Math.cos(angle) * distance, 45 + rng() * 28, Math.sin(angle) * distance);
      cloud.userData.speed = 0.6 + rng() * 0.8;
      this.clouds.push(cloud);
      this.scene.add(cloud);
    }

    // Balões coloridos.
    const balloonColors = [this.theme.accent, this.theme.curbA, this.theme.curbB, this.theme.tree, this.theme.mountain];
    for (let i = 0; i < 10; i++) {
      const group = new THREE.Group();
      const balloon = new THREE.Mesh(
        new THREE.SphereGeometry(2.2, 12, 10),
        new THREE.MeshStandardMaterial({ color: balloonColors[i % balloonColors.length], roughness: 0.4 }),
      );
      balloon.scale.y = 1.2;
      group.add(balloon);
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(1, 0.8, 1),
        new THREE.MeshStandardMaterial({ color: 0x9c6b3f }),
      );
      basket.position.y = -3.4;
      group.add(basket);
      const theta = rng() * Math.PI * 2;
      const radius = 185 + rng() * 60;
      group.position.set(Math.cos(theta) * radius, 16 + rng() * 16, Math.sin(theta) * radius);
      group.userData.baseY = group.position.y;
      group.userData.phase = rng() * Math.PI * 2;
      this.balloons.push(group);
      this.scene.add(group);
    }

    // Bandeirinhas próximas à pista.
    const flagColors = [this.theme.accent, this.theme.curbA, this.theme.curbB, this.theme.tree, this.theme.mountain];
    for (let i = 0; i < 26; i++) {
      const sample = this.track.samples[Math.floor((i / 26) * this.track.samples.length)];
      const side = i % 2 === 0 ? 1 : -1;
      const offset = sample.width / 2 + 6;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 4.4, 5),
        new THREE.MeshStandardMaterial({ color: 0xe9eef7 }),
      );
      pole.position.set(sample.x + sample.normalX * offset * side, 2.2, sample.z + sample.normalZ * offset * side);
      this.scene.add(pole);
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 1.4),
        new THREE.MeshStandardMaterial({ color: flagColors[i % flagColors.length], side: THREE.DoubleSide }),
      );
      flag.position.set(
        sample.x + sample.normalX * (offset + 1.2) * side,
        4.1,
        sample.z + sample.normalZ * (offset + 1.2) * side,
      );
      flag.rotation.y = sample.heading + Math.PI / 2;
      this.scene.add(flag);
    }
  }

  private buildCoins(): void {
    const geo = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 18);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd23f,
      metalness: 0.65,
      roughness: 0.25,
      emissive: 0x7a5a00,
      emissiveIntensity: 0.35,
    });
    for (const coin of this.track.coins) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(coin.x, 1.1, coin.z);
      mesh.rotation.x = Math.PI / 2;
      mesh.rotation.z = coin.angle;
      mesh.userData.baseY = 1.1;
      mesh.userData.phase = coin.id * 0.7;
      this.coinMeshes.set(coin.id, mesh);
      this.scene.add(mesh);
    }
  }

  private buildItemBoxes(): void {
    const colors = [0xff5ea8, 0x6ee7ff, 0xffe066, 0x9b8cff];
    for (const box of this.track.itemBoxes) {
      const group = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 1.7, 1.7),
        new THREE.MeshStandardMaterial({
          color: colors[box.id % colors.length],
          emissive: colors[box.id % colors.length],
          emissiveIntensity: 0.4,
          transparent: true,
          opacity: 0.88,
          roughness: 0.3,
        }),
      );
      group.add(core);
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1.78, 1.78, 1.78)),
        new THREE.LineBasicMaterial({ color: 0xffffff }),
      );
      group.add(edges);
      const inner = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.9, 0.9),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }),
      );
      inner.rotation.set(0.6, 0.4, 0);
      group.add(inner);
      group.position.set(box.x, 1.5, box.z);
      group.userData.baseY = 1.5;
      group.userData.phase = box.id;
      this.boxMeshes.set(box.id, group);
      this.scene.add(group);
    }
  }

  private buildBoostPads(): void {
    const texture = boostTexture();
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    for (const pad of this.track.boostPads) {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(6, 8),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.9, depthWrite: false }),
      );
      mesh.rotation.order = "YXZ";
      mesh.rotation.y = pad.angle;
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(pad.x, 0.08, pad.z);
      mesh.userData.padId = pad.id;
      this.padMeshes.set(pad.id, mesh);
      this.scene.add(mesh);
    }
  }

  setCoinActive(id: number, active: boolean): void {
    const mesh = this.coinMeshes.get(id);
    if (mesh) mesh.visible = active;
  }

  setBoxActive(id: number, active: boolean): void {
    const mesh = this.boxMeshes.get(id);
    if (mesh) mesh.visible = active;
  }

  showAllCoins(): void {
    for (const mesh of this.coinMeshes.values()) mesh.visible = true;
  }

  showAllBoxes(): void {
    for (const mesh of this.boxMeshes.values()) mesh.visible = true;
  }

  update(dt: number, elapsed: number): void {
    this.elapsed = elapsed;
    for (const [id, mesh] of this.coinMeshes) {
      if (!mesh.visible) continue;
      const phase = mesh.userData.phase as number;
      mesh.rotation.y += dt * 2.4;
      mesh.position.y = (mesh.userData.baseY as number) + Math.sin(this.elapsed * 2 + phase) * 0.12;
      void id;
    }
    for (const [id, group] of this.boxMeshes) {
      if (!group.visible) continue;
      const phase = group.userData.phase as number;
      group.rotation.y += dt * 1.4;
      group.rotation.x = Math.sin(this.elapsed * 1.2 + phase) * 0.15;
      group.position.y = (group.userData.baseY as number) + Math.sin(this.elapsed * 1.8 + phase) * 0.18;
      void id;
    }
    for (const [id, pad] of this.padMeshes) {
      const material = pad.material as THREE.MeshBasicMaterial;
      material.opacity = 0.62 + Math.sin(this.elapsed * 5 + id) * 0.24;
    }
    for (const cloud of this.clouds) {
      cloud.position.x += (cloud.userData.speed as number) * dt;
      if (cloud.position.x > 330) cloud.position.x = -330;
    }
    for (const balloon of this.balloons) {
      const phase = balloon.userData.phase as number;
      balloon.position.y = (balloon.userData.baseY as number) + Math.sin(this.elapsed * 0.7 + phase) * 1.2;
      balloon.rotation.y += dt * 0.15;
    }
  }

  dispose(): void {
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose();
    });
  }
}



