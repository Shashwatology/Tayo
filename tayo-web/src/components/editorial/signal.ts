import {
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineLoop,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";

export function createSignal(host: HTMLDivElement) {
  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.domElement.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;";
  host.appendChild(renderer.domElement);
  const scene = new Scene();
  const group = new Group();
  scene.add(group);
  const camera = new OrthographicCamera(-3, 3, 2, -2, 0.1, 30);
  camera.position.set(4.2, 3.4, 6.6);
  camera.lookAt(0, 0, 0);
  const layers: LineLoop<BufferGeometry, LineBasicMaterial>[] = [];
  for (let layer = 0; layer < 32; layer++) {
    const t = layer / 31;
    const points = Array.from({ length: 181 }, (_, i) => {
      const a = (i / 180) * Math.PI * 2;
      const radius =
        1.68 - Math.sin(t * Math.PI) * 0.17 + Math.sin(3 * a + t * 3) * 0.12;
      return new Vector3(
        Math.cos(a) * radius,
        (t - 0.5) * 1.54 + Math.sin(a * 2 + t * 4) * 0.15,
        Math.sin(a) * radius * 0.82,
      );
    });
    const contour = new LineLoop(
      new BufferGeometry().setFromPoints(points),
      new LineBasicMaterial({
        color: layer === 22 ? 0xff875f : 0xb4c8ad,
        transparent: true,
        opacity: layer === 22 ? 1 : 0.6,
      }),
    );
    group.add(contour);
    layers.push(contour);
  }
  const render = () => renderer.render(scene, camera);
  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    const halfHeight = 1.65;
    const aspect = width / height;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  resize();
  host.dataset.rendered = "true";
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  function point(event: PointerEvent) {
    if (preference.matches || event.pointerType !== "mouse") return;
    const box = host.getBoundingClientRect();
    group.rotation.y = ((event.clientX - box.left) / box.width - 0.5) * 0.55;
    group.rotation.x = ((event.clientY - box.top) / box.height - 0.5) * 0.13;
    render();
  }
  function clear() {
    group.rotation.set(0, 0, 0);
    render();
  }
  function lost(event: Event) {
    event.preventDefault();
    delete host.dataset.rendered;
    renderer.domElement.style.visibility = "hidden";
  }
  function restored() {
    renderer.domElement.style.visibility = "";
    resize();
    host.dataset.rendered = "true";
  }
  host.addEventListener("pointermove", point);
  host.addEventListener("pointerleave", clear);
  preference.addEventListener("change", clear);
  renderer.domElement.addEventListener("webglcontextlost", lost);
  renderer.domElement.addEventListener("webglcontextrestored", restored);
  return () => {
    host.removeEventListener("pointermove", point);
    host.removeEventListener("pointerleave", clear);
    preference.removeEventListener("change", clear);
    renderer.domElement.removeEventListener("webglcontextlost", lost);
    renderer.domElement.removeEventListener("webglcontextrestored", restored);
    resizeObserver.disconnect();
    layers.forEach((line) => {
      line.geometry.dispose();
      line.material.dispose();
    });
    renderer.dispose();
    renderer.domElement.remove();
    delete host.dataset.rendered;
  };
}
