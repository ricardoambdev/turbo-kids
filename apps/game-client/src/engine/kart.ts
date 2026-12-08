import * as THREE from "three";
import { characterById, vehicleById, type CharacterId, type VehicleId } from "@turbo-kids/shared";

export interface KartModel {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteer: THREE.Group[];
  flames: THREE.Mesh[];
  driver: THREE.Group;
  update(dt: number, speed: number, steer: number, boosting: boolean): void;
}

const wheelGeo = (() => {
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 0.46, 16);
  geo.rotateZ(Math.PI / 2);
  return geo;
})();

const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.48, 10);

function mat(color: number, options: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...options });
}

function box(w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function sphere(radius: number, material: THREE.Material, x = 0, y = 0, z = 0, segments = 14): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, Math.max(8, segments - 4)), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

function cone(radius: number, height: number, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 8), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

function buildDriver(character: CharacterId): THREE.Group {
  const info = characterById(character);
  const group = new THREE.Group();
  group.position.set(0, 0.72, -0.25);

  const bodyMat = mat(info.color, { roughness: 0.7 });
  const accentMat = mat(info.accent, { roughness: 0.7 });
  const whiteMat = mat(0xf7f7fa, { roughness: 0.65 });
  const blackMat = mat(0x24242b, { roughness: 0.6 });

  const torso = sphere(0.46, bodyMat, 0, 0.25, 0, 12);
  torso.scale.set(1, 1.05, 0.9);
  group.add(torso);

  const helmet = sphere(0.44, bodyMat, 0, 0.98, 0, 16);
  helmet.scale.set(1, 1, 0.95);
  group.add(helmet);

  // Viseira / rosto.
  const visor = sphere(0.32, mat(0x1c2430, { roughness: 0.3, metalness: 0.4 }), 0, 0.98, 0.3, 12);
  visor.scale.set(1.05, 0.62, 0.55);
  group.add(visor);

  const snout = sphere(0.16, whiteMat, 0, 0.84, 0.42, 10);
  snout.scale.set(1.1, 0.8, 0.8);
  group.add(snout);

  const nose = sphere(0.07, blackMat, 0, 0.88, 0.5, 8);
  group.add(nose);

  const eyeMat = mat(0x1b1b22, { roughness: 0.3 });
  for (const x of [-0.16, 0.16]) {
    group.add(sphere(0.055, eyeMat, x, 1.05, 0.36, 8));
  }

  switch (character) {
    case "lion": {
      const mane = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.15, 8, 18), accentMat);
      mane.position.set(0, 0.98, -0.02);
      mane.rotation.x = Math.PI / 2.35;
      group.add(mane);
      for (const side of [-1, 1]) {
        const ear = cone(0.13, 0.22, accentMat, side * 0.3, 1.35, 0);
        ear.rotation.z = side * -0.25;
        group.add(ear);
      }
      break;
    }
    case "panda": {
      for (const side of [-1, 1]) {
        group.add(sphere(0.16, blackMat, side * 0.32, 1.29, 0, 10));
        const patch = sphere(0.13, blackMat, side * 0.17, 1.06, 0.34, 10);
        patch.scale.set(1.15, 1.35, 0.4);
        group.add(patch);
      }
      break;
    }
    case "rabbit": {
      for (const side of [-1, 1]) {
        const ear = sphere(0.12, bodyMat, side * 0.17, 1.48, -0.04, 10);
        ear.scale.set(0.7, 2.1, 0.5);
        ear.rotation.z = side * 0.12;
        group.add(ear);
        const inner = sphere(0.07, mat(0xffa6c9), side * 0.17, 1.48, 0.02, 8);
        inner.scale.set(0.7, 2.1, 0.5);
        group.add(inner);
      }
      break;
    }
    case "fox": {
      for (const side of [-1, 1]) {
        const ear = cone(0.18, 0.42, bodyMat, side * 0.26, 1.34, 0);
        ear.rotation.z = side * -0.2;
        group.add(ear);
        const tip = cone(0.09, 0.2, blackMat, side * 0.28, 1.5, 0);
        tip.rotation.z = side * -0.2;
        group.add(tip);
      }
      const muzzle = cone(0.17, 0.4, whiteMat, 0, 0.86, 0.48);
      muzzle.rotation.x = Math.PI / 2.2;
      group.add(muzzle);
      break;
    }
    case "dino": {
      const snout = box(0.34, 0.22, 0.4, mat(0x2f9e44), 0, 0.82, 0.38);
      group.add(snout);
      for (let i = 0; i < 3; i++) {
        const spike = cone(0.09, 0.28, mat(0xffd23f), 0, 1.3 + i * 0.08, -0.22 + i * 0.16);
        spike.rotation.x = -0.5;
        group.add(spike);
      }
      const tail = cone(0.18, 0.9, mat(0x2f9e44), 0, 0.2, -1.9);
      tail.rotation.x = Math.PI / 2;
      group.add(tail);
      break;
    }
    case "cat": {
      for (const side of [-1, 1]) {
        const ear = cone(0.17, 0.34, bodyMat, side * 0.26, 1.3, 0);
        ear.rotation.z = side * -0.15;
        group.add(ear);
        const inner = cone(0.09, 0.18, mat(0xffc2d4), side * 0.26, 1.31, 0.03);
        inner.rotation.z = side * -0.15;
        group.add(inner);
      }
      for (let i = 0; i < 3; i++) {
        for (const side of [-1, 1]) {
          const whisker = box(0.36, 0.015, 0.015, whiteMat, side * 0.36, 0.86 + i * 0.04, 0.4);
          whisker.rotation.z = side * (0.15 - i * 0.15);
          group.add(whisker);
        }
      }
      break;
    }
  }

  return group;
}

export function createKart(character: CharacterId, vehicle: VehicleId): KartModel {
  const charInfo = characterById(character);
  const vehInfo = vehicleById(vehicle);
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const paint = mat(vehInfo.color, { roughness: 0.35, metalness: 0.25 });
  const accent = mat(vehInfo.accent, { roughness: 0.45 });
  const dark = mat(0x24262e, { roughness: 0.8 });
  const metal = mat(0xb9c3d6, { metalness: 0.6, roughness: 0.3 });

  // Chassi e carenagem.
  bodyGroup.add(box(2.15, 0.42, 3.3, paint, 0, 0.62, 0));
  const nose = box(1.55, 0.3, 1.15, paint, 0, 0.74, 1.75);
  nose.rotation.x = -0.08;
  bodyGroup.add(nose);
  bodyGroup.add(box(1.1, 0.18, 0.55, accent, 0, 0.94, 2.18));
  bodyGroup.add(box(2.5, 0.26, 0.5, accent, 0, 0.5, 1.9));
  bodyGroup.add(box(0.34, 0.4, 1.9, accent, 1.08, 0.62, -0.15));
  bodyGroup.add(box(0.34, 0.4, 1.9, accent, -1.08, 0.62, -0.15));

  // Assoalho e banco.
  bodyGroup.add(box(1.6, 0.16, 1.6, dark, 0, 0.86, -0.35));
  const seat = box(0.85, 0.7, 0.55, dark, 0, 1.05, -0.72);
  seat.rotation.x = -0.18;
  bodyGroup.add(seat);

  // Motor e escapamentos.
  bodyGroup.add(box(1.05, 0.55, 0.7, metal, 0, 0.86, -1.55));
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 8), metal);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side * 0.4, 0.86, -1.95);
    bodyGroup.add(pipe);
  }

  // Aerofólio.
  bodyGroup.add(box(2.5, 0.12, 0.55, accent, 0, 1.52, -1.55));
  for (const side of [-1, 1]) {
    bodyGroup.add(box(0.12, 0.5, 0.16, dark, side * 0.9, 1.28, -1.55));
  }

  // Veículo futurista ganha detalhes luminosos.
  if (vehicle === "future") {
    const glow = new THREE.MeshBasicMaterial({ color: vehInfo.accent });
    bodyGroup.add(box(0.12, 0.06, 2.8, glow, 0.4, 1.02, 0));
    bodyGroup.add(box(0.12, 0.06, 2.8, glow, -0.4, 1.02, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 6, 16), glow);
    ring.position.set(0, 1.0, -1.1);
    ring.rotation.x = Math.PI / 2;
    bodyGroup.add(ring);
  }

  // Faróis e lanterna.
  for (const side of [-1, 1]) {
    bodyGroup.add(sphere(0.13, new THREE.MeshBasicMaterial({ color: 0xfff2b0 }), side * 0.45, 0.78, 2.1, 8));
    bodyGroup.add(box(0.3, 0.12, 0.08, new THREE.MeshBasicMaterial({ color: 0xff3344 }), side * 0.6, 0.74, -1.78));
  }

  // Piloto.
  const driver = buildDriver(character);
  driver.scale.setScalar(1.02);
  bodyGroup.add(driver);

  // Rodas.
  const wheels: THREE.Mesh[] = [];
  const frontSteer: THREE.Group[] = [];
  const tireMat = mat(0x1d1f26, { roughness: 0.9 });
  const positions: Array<[number, number, boolean]> = [
    [-1.18, 1.12, true],
    [1.18, 1.12, true],
    [-1.18, -1.12, false],
    [1.18, -1.12, false],
  ];
  for (const [x, z, front] of positions) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.5, z);
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.castShadow = true;
    wheel.add(new THREE.Mesh(hubGeo, new THREE.MeshStandardMaterial({ color: vehInfo.accent, metalness: 0.6, roughness: 0.3 })));
    pivot.add(wheel);
    group.add(pivot);
    wheels.push(wheel);
    if (front) frontSteer.push(pivot);
  }

  // Chamas de turbo.
  const flames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const flameMat2 = new THREE.MeshBasicMaterial({ color: 0x7cf7ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const side of [-1, 1]) {
    const flame = cone(0.22, 1.1, flameMat, side * 0.4, 0.82, -2.35);
    flame.rotation.x = -Math.PI / 2;
    flame.visible = false;
    group.add(flame);
    flames.push(flame);
    const inner = cone(0.12, 0.7, flameMat2, side * 0.4, 0.82, -2.4);
    inner.rotation.x = -Math.PI / 2;
    inner.visible = false;
    group.add(inner);
    flames.push(inner);
  }

  // Sombra suave (funciona mesmo sem shadow maps).
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 20),
    new THREE.MeshBasicMaterial({ color: 0x1a2a12, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.045;
  shadow.scale.set(1.15, 1.45, 1);
  group.add(shadow);

  // Bandana/cor do personagem para diferenciar os pilotos.
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.35),
    new THREE.MeshBasicMaterial({ color: charInfo.color, side: THREE.DoubleSide }),
  );
  flag.position.set(0.9, 1.85, -1.5);
  bodyGroup.add(flag);

  let spin = 0;
  return {
    group,
    wheels,
    frontSteer,
    flames,
    driver,
    update(dt: number, speed: number, steer: number, boosting: boolean): void {
      spin += (speed / 0.5) * dt;
      for (const wheel of wheels) wheel.rotation.x = spin;
      for (const pivot of frontSteer) pivot.rotation.y += (steer * 0.42 - pivot.rotation.y) * Math.min(1, dt * 12);
      for (const flame of flames) {
        flame.visible = boosting;
        if (boosting) {
          const flicker = 0.75 + Math.random() * 0.5;
          flame.scale.set(1, flicker, 1);
        }
      }
      const bob = Math.sin(spin * 0.5) * Math.min(0.03, Math.abs(speed) * 0.001);
      bodyGroup.position.y = bob;
    },
  };
}

export function createNameTag(nickname: string, color: number): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext("2d")!;
  const hex = `#${color.toString(16).padStart(6, "0")}`;
  ctx.fillStyle = "rgba(10, 16, 38, 0.72)";
  ctx.beginPath();
  const r = 20;
  ctx.moveTo(r, 0);
  ctx.lineTo(256 - r, 0);
  ctx.quadraticCurveTo(256, 0, 256, r);
  ctx.lineTo(256, 72 - r);
  ctx.quadraticCurveTo(256, 72, 256 - r, 72);
  ctx.lineTo(r, 72);
  ctx.quadraticCurveTo(0, 72, 0, 72 - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.fill();
  ctx.strokeStyle = hex;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.font = "700 34px 'Trebuchet MS', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(nickname.slice(0, 14), 128, 38);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, depthWrite: false, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.7, 0.76, 1);
  sprite.position.y = 2.75;
  return sprite;
}
