import * as THREE from "three";
import { QUALITY_SETTINGS, type GraphicsQuality } from "@turbo-kids/shared";

export class GameRenderer {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  private canvas: HTMLCanvasElement;
  private quality: GraphicsQuality;
  private onResize = () => this.resize();

  constructor(canvas: HTMLCanvasElement, scene: THREE.Scene, quality: GraphicsQuality = "media") {
    this.canvas = canvas;
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality !== "baixa",
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.1, 700);
    this.camera.position.set(0, 12, 26);
    this.applyQuality(quality);
    this.resize();
    window.addEventListener("resize", this.onResize);
    // A cena é recebida por referência; nenhum clone é necessário.
    void scene;
  }

  applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const settings = QUALITY_SETTINGS[quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.pixelRatio));
    this.renderer.shadowMap.enabled = settings.shadows;
    this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }

  resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  render(scene: THREE.Scene): void {
    this.renderer.render(scene, this.camera);
  }

  dispose(): void {
    window.removeEventListener("resize", this.onResize);
    this.renderer.dispose();
  }

  get qualityLevel(): GraphicsQuality {
    return this.quality;
  }

  get element(): HTMLCanvasElement {
    return this.canvas;
  }
}
