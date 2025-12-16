import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

let camera, scene, renderer;
let controller, reticle;
let modelTemplate = null;
let textureFromDB = null;

let hitTestSource = null;
let hitTestSourceRequested = false;

const overlayContent = document.getElementById("text");
const startARButton = document.getElementById("start-ar");
const saveButton = document.getElementById("save");

startARButton.disabled = true;
startARButton.style.opacity = "0.5";
startARButton.style.pointerEvents = "none";

let isDataSaved = false;


const API_BASE = "http://192.168.1.42:5000";


init();
animate();

/* -------------------- INIT -------------------- */

function init() {
  scene = new THREE.Scene();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));

  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(1, 2, 1);
  scene.add(dirLight);

  camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 20);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  document.body.appendChild(renderer.domElement);

  loadModel();

  setupReticle();
  setupController();

  window.addEventListener("resize", onWindowResize);
  saveButton.addEventListener("click", uploadData);
  startARButton.addEventListener("click", startAR);
}

/* -------------------- UPLOAD -------------------- */

async function uploadData() {
  const image = document.getElementById("imageInput").files[0];
  const text = document.getElementById("textInput").value.trim();

  if (!image) {
    alert("Please select an image");
    return;
  }

  if (!text) {
    alert("Please enter text");
    return;
  }

  const formData = new FormData();
  formData.append("image", image);
  formData.append("text", text);

  try {
    const res = await fetch(`${API_BASE}/api/upload`, {
      method: "POST",
      body: formData
    });

    if (!res.ok) {
      throw new Error("Upload failed");
    }

    // ✅ Mark as saved
    isDataSaved = true;

    // ✅ Enable Start AR
    startARButton.disabled = false;
    startARButton.style.opacity = "1";
    startARButton.style.pointerEvents = "auto";

    alert("Data saved successfully. You can now start AR.");

  } catch (err) {
    console.error(err);
    alert("Failed to save data");
  }
}


/* -------------------- FETCH TEXTURE -------------------- */

async function fetchTexture() {
  const res = await fetch(`${API_BASE}/api/data`);
  const data = await res.json();
  console.log(data)

  return new THREE.TextureLoader().load(`${API_BASE}${data.imageUrl}`);
}

/* -------------------- MODEL -------------------- */

function loadModel() {
  const loader = new GLTFLoader();
  loader.load("/Frame_Model.glb", (gltf) => {
    modelTemplate = gltf.scene;
    modelTemplate.scale.set(0.1, 0.1, 0.1);
    // modelTemplate.rotateY(-Math.PI / 2);
    // let imageName = ["person.jpg", "person1.avif"]
    // const texture = new THREE.TextureLoader().load(imageName[0])
    // texture.wrapS = THREE.RepeatWrapping;
    // texture.wrapT = THREE.RepeatWrapping;
    // texture.repeat.set(1, 1);
    // texture.flipY = false
    // texture.flipX=false
    // texture.center.set(0.5, 0.5);
    // texture.rotation = Math.PI/2 ; // 90 degrees
    // texture.needsUpdate = true;
    // applyTexture(texture)
    // scene.add(modelTemplate)
    // camera.position.set(0, 2, 4)
  });
}

/* -------------------- AR -------------------- */

async function startAR() {
  if (!isDataSaved) {
    alert("Please upload image and text first");
    return;
  }

  if (!navigator.xr) {
    alert("WebXR not supported");
    return;
  }

  textureFromDB = await fetchTexture();
  textureFromDB.flipY = false
  textureFromDB.colorSpace=THREE.SRGBColorSpace
  applyTexture(textureFromDB);

  const session = await navigator.xr.requestSession("immersive-ar", {
    requiredFeatures: ["hit-test"],
    optionalFeatures: ["dom-overlay"],
    domOverlay: { root: overlayContent }
  });

  renderer.xr.setReferenceSpaceType("local");
  renderer.xr.setSession(session);

  startARButton.style.display = "none";

  session.addEventListener("end", () => {
    hitTestSourceRequested = false;
    hitTestSource = null;
    startARButton.style.display = "block";
  });
}


/* -------------------- APPLY TEXTURE -------------------- */

function applyTexture(texture) {
  modelTemplate.traverse((child) => {
    if (child.isMesh && child.name === "PH_Image") {
      child.material = new THREE.MeshStandardMaterial({ map: texture });
      child.material.needsUpdate = true;
      console.log(child.geometry.attributes.uv);
      const uv = child.geometry.attributes.uv;

      // for (let i = 0; i < uv.array.length; i += 2) {
      //   uv.array[i] = (uv.array[i] - 0.3926) / (0.6073 - 0.3926);
      //   uv.array[i + 1] = (uv.array[i + 1] - 0.2676) / (0.4823 - 0.2676);
      // }

      // uv.needsUpdate = true;
    }
  });
}

/* -------------------- CONTROLLER -------------------- */

function setupController() {
  controller = renderer.xr.getController(0);
  controller.addEventListener("select", onSelect);
  scene.add(controller);
}

function onSelect() {
  if (!reticle.visible || !modelTemplate) return;

  const placed = modelTemplate.clone();
  placed.position.setFromMatrixPosition(reticle.matrix);
  placed.lookAt(camera.position);
  placed.rotateY(-Math.PI / 2);
  scene.add(placed);
}

/* -------------------- RETICLE -------------------- */

function setupReticle() {
  reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.1, 0.12, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);
}

/* -------------------- RENDER LOOP -------------------- */

function animate() {
  renderer.setAnimationLoop(render);
}

function render(_, frame) {
  if (frame) {
    const referenceSpace = renderer.xr.getReferenceSpace();
    const session = renderer.xr.getSession();

    if (!hitTestSourceRequested) {
      session.requestReferenceSpace("viewer").then((viewerSpace) => {
        session.requestHitTestSource({ space: viewerSpace }).then((source) => {
          hitTestSource = source;
        });
      });
      hitTestSourceRequested = true;
    }

    if (hitTestSource) {
      const hitTestResults = frame.getHitTestResults(hitTestSource);
      if (hitTestResults.length) {
        const pose = hitTestResults[0].getPose(referenceSpace);
        reticle.visible = true;
        reticle.matrix.fromArray(pose.transform.matrix);
      } else {
        reticle.visible = false;
      }
    }
  }

  renderer.render(scene, camera);
}

/* -------------------- RESIZE -------------------- */

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
