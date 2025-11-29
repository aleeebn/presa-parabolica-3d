// ===== DOM =====
const container = document.getElementById('rendererContainer');
const sliderH = document.getElementById('h');
const sliderR = document.getElementById('r');
const hValueSp = document.getElementById('h-val');
const rValueSp = document.getElementById('r-val');
const btnReset = document.getElementById('btn-reset');
const btnCapture = document.getElementById('btn-img');

// ===== Three.js base =====
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xeaf7ff);

// z es "arriba"
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
camera.position.set(120, -220, 140);
camera.up.set(0, 0, 1);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio || 1);
container.appendChild(renderer.domElement);

// ===== Controles de cámara =====
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.12;
controls.enableZoom = true;
controls.enablePan = true;

// ===== Luces =====
const ambient = new THREE.AmbientLight(0xffffff, 0.7);
scene.add(ambient);
const dir = new THREE.DirectionalLight(0xffffff, 0.7);
dir.position.set(200, 200, 200);
scene.add(dir);

// ===== Referencias de malla =====
let presaMesh = null;
let aguaSuperficie = null;
let floor = null;

// ===== Parámetros =====
let params = {
  H: parseFloat(sliderH.value),
  R: parseFloat(sliderR.value),
  depth: 120 // profundidad de la presa en el eje Y
};
let targetH = params.H;
let currentH = params.H;

// ===== Helpers =====
function resize() {
  const w = container.clientWidth;
  const h = container.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ===== Piso =====
function createFloor() {
  if (floor) { scene.remove(floor); floor.geometry.dispose(); floor.material.dispose(); }
  const geo = new THREE.PlaneGeometry(800, 800);
  const mat = new THREE.MeshPhongMaterial({ color: 0xe8f6ff });
  floor = new THREE.Mesh(geo, mat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -2;
  scene.add(floor);
}

// ===== Presa 3D (extrusión del perfil parabólico) =====
function createPresa(H, R) {
  if (presaMesh) { scene.remove(presaMesh); presaMesh.geometry.dispose(); presaMesh.material.dispose(); }

  const ancho = Math.sqrt(R * Math.max(0.0001, H));
  const step = Math.max(ancho / 80, 0.25);

  const pts = [];
  for (let x = -ancho; x <= ancho + 1e-6; x += step) {
    const z = (x * x) / R;
    pts.push(new THREE.Vector2(x, z));
  }

  const shape = new THREE.Shape();
  shape.moveTo(pts[0].x, pts[0].y);
  pts.forEach(p => shape.lineTo(p.x, p.y));
  // cerrar contra el fondo (z=0)
  shape.lineTo(pts[pts.length - 1].x, 0);
  shape.lineTo(pts[0].x, 0);
  shape.closePath();

  const extrudeSettings = { depth: params.depth, bevelEnabled: false };
  const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  const mat = new THREE.MeshPhongMaterial({ color: 0x9aaeb3, transparent: true, opacity: 0.95 });
  presaMesh = new THREE.Mesh(geo, mat);

  // orientar para que Z sea vertical y centrar profundidad en Y
  presaMesh.rotation.x = -Math.PI / 2;
  presaMesh.position.set(0, -params.depth / 2, 0);

  scene.add(presaMesh);
}

// ===== Agua en 2D (superficie plana, sin movimiento) =====
function createAguaSuperficie(H, R) {
  if (aguaSuperficie) { scene.remove(aguaSuperficie); aguaSuperficie.geometry.dispose(); aguaSuperficie.material.dispose(); }

  const ancho = Math.sqrt(R * Math.max(0.0001, H));

  // plano del tamaño del espejo de agua (ancho x profundidad)
  const geo = new THREE.PlaneGeometry(ancho * 2, params.depth);
  const mat = new THREE.MeshPhongMaterial({
    color: 0x1e90ff,
    opacity: 0.7,
    transparent: true,
    side: THREE.DoubleSide
  });

  aguaSuperficie = new THREE.Mesh(geo, mat);
  aguaSuperficie.rotation.x = -Math.PI / 2;
  aguaSuperficie.position.set(0, -params.depth / 2, H); // a la altura H

  scene.add(aguaSuperficie);
}

// ===== Volumen (sección parabólica extruida) =====
// Área 2D entre z=H y z=x^2/R, para x en [-A, A], A = sqrt(RH):
//   A_seccion = (4/3) * sqrt(R) * H^(3/2)
// Volumen = área * profundidad (params.depth)
function calcularVolumen(H, R) {
  const area = (4 / 3) * Math.sqrt(R) * Math.pow(H, 1.5);
  const vol = area * params.depth;
  return vol; // m^3 si unidades base están en metros
}

// ===== Reconstruir escena =====
function rebuild(H, R) {
  createFloor();
  createPresa(H, R);
  createAguaSuperficie(H, R);
  const vol = calcularVolumen(H, R);
  // Si tienes un lugar en HTML para mostrar el volumen, puedes actualizarlo aquí.
  // En este index no hay un span específico, así que lo omitimos.
}

// ===== UI =====
hValueSp.textContent = sliderH.value;
rValueSp.textContent = sliderR.value;

sliderH.addEventListener('input', (e) => {
  const H = parseFloat(e.target.value);
  hValueSp.textContent = e.target.value;
  targetH = H;
  currentH = H; // actualización directa (sin animación)
  createAguaSuperficie(currentH, params.R);
});

sliderR.addEventListener('input', (e) => {
  const R = parseFloat(e.target.value);
  rValueSp.textContent = e.target.value;
  params.R = R;
  rebuild(currentH, params.R);
});

btnReset.addEventListener('click', () => {
  sliderH.value = 20; sliderR.value = 15;
  hValueSp.textContent = '20'; rValueSp.textContent = '15';
  params.H = 20; params.R = 15; targetH = currentH = 20;
  rebuild(20, 15);
});

btnCapture.addEventListener('click', () => {
  renderer.render(scene, camera);
  const dataURL = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataURL; a.download = 'simulador_presa_3d.png';
  a.click();
});

// ===== Inicialización =====
resize();
rebuild(params.H, params.R);

// ===== Animación (solo cámara) =====
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();



  