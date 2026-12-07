/**
 * WebGL paper cards for the Knowledge Bank.
 * Original scene: canvas-textured planes, pointer tilt. No third-party assets.
 * Three.js is injected only when the stage is near the viewport and motion is allowed.
 */
(function () {
  "use strict";

  var reduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var narrow = window.matchMedia && window.matchMedia("(max-width: 800px)").matches;

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector("script[data-revamp-three]");
      if (existing) {
        existing.addEventListener("load", function () {
          resolve(window.THREE);
        });
        existing.addEventListener("error", reject);
        return;
      }
      var script = document.createElement("script");
      script.src = "assets/vendor/three/wp-three-all.min.js?v=1";
      script.defer = true;
      script.setAttribute("data-revamp-three", "");
      script.onload = function () {
        resolve(window.THREE);
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function textureFor(THREE, title, kicker) {
    var canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 680;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#101624";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "rgba(226,200,120,0.55)";
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);
    ctx.fillStyle = "#e2c878";
    ctx.font = "600 28px sans-serif";
    ctx.fillText((kicker || "TOOL").toUpperCase(), 48, 90);
    ctx.fillStyle = "#f5f7fb";
    ctx.font = "600 54px Georgia, serif";
    var words = String(title || "").split(" ");
    var line = "";
    var y = 180;
    words.forEach(function (word) {
      var next = line ? line + " " + word : word;
      if (ctx.measureText(next).width > 400) {
        ctx.fillText(line, 48, y);
        line = word;
        y += 64;
      } else {
        line = next;
      }
    });
    if (line) ctx.fillText(line, 48, y);
    var tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function boot(THREE, stage, buttons) {
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(stage.clientWidth, 420);
    stage.appendChild(renderer.domElement);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(32, stage.clientWidth / 420, 0.1, 40);
    camera.position.set(0, 0.15, 7.2);
    var group = new THREE.Group();
    scene.add(group);
    var meshes = [];
    buttons.forEach(function (button, i) {
      var n = buttons.length;
      var ang = (i - (n - 1) / 2) * 0.22;
      var geo = new THREE.PlaneGeometry(1.15, 1.52);
      var mat = new THREE.MeshBasicMaterial({
        map: textureFor(THREE, button.querySelector(".revamp-dock__name").textContent, button.querySelector(".revamp-dock__kicker").textContent),
        side: THREE.DoubleSide,
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(Math.sin(ang) * 2.15, Math.cos(i) * 0.04, Math.cos(ang) * 0.35);
      mesh.rotation.y = -ang * 0.55;
      mesh.userData.id = button.getAttribute("data-kb-id");
      mesh.userData.home = mesh.position.clone();
      mesh.userData.baseY = mesh.rotation.y;
      group.add(mesh);
      meshes.push(mesh);
    });
    var raycaster = new THREE.Raycaster();
    var pointer = new THREE.Vector2(0, 0);
    var targetRot = { x: 0, y: 0 };
    var hovered = null;
    var running = true;
    var frame = 0;

    function resize() {
      if (!stage.clientWidth) return;
      camera.aspect = stage.clientWidth / 420;
      camera.updateProjectionMatrix();
      renderer.setSize(stage.clientWidth, 420);
    }

    function setVisible(ids) {
      meshes.forEach(function (mesh) {
        var on = !ids || ids.indexOf(mesh.userData.id) !== -1;
        mesh.visible = on;
      });
    }

    function lift(id) {
      meshes.forEach(function (mesh) {
        mesh.userData.lift = mesh.userData.id === id ? 0.55 : 0;
      });
    }

    stage.addEventListener("pointermove", function (ev) {
      var rect = stage.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      targetRot.y = pointer.x * 0.28;
      targetRot.x = pointer.y * 0.12;
      raycaster.setFromCamera(pointer, camera);
      var hits = raycaster.intersectObjects(meshes.filter(function (m) { return m.visible; }));
      hovered = hits.length ? hits[0].object : null;
      stage.style.cursor = hovered ? "pointer" : "";
    });

    stage.addEventListener("pointerleave", function () {
      targetRot.x = 0;
      targetRot.y = 0;
      hovered = null;
    });

    stage.addEventListener("click", function () {
      if (!hovered) return;
      var id = hovered.userData.id;
      var button = stage.parentElement.querySelector('[data-kb-id="' + id + '"]');
      if (button) button.click();
    });

    document.addEventListener("revamp:kb-filter", function (ev) {
      setVisible(ev.detail && ev.detail.ids);
    });
    document.addEventListener("revamp:kb-select", function (ev) {
      if (ev.detail) lift(ev.detail.id);
    });

    window.addEventListener("resize", resize);

    var observer = new IntersectionObserver(function (entries) {
      running = entries.some(function (entry) { return entry.isIntersecting; });
      if (running) loop();
    });
    observer.observe(stage);

    function loop() {
      if (!running) return;
      frame = requestAnimationFrame(loop);
      group.rotation.y += (targetRot.y - group.rotation.y) * 0.08;
      group.rotation.x += (targetRot.x - group.rotation.x) * 0.08;
      meshes.forEach(function (mesh) {
        var liftTo = mesh.userData.lift || (mesh === hovered ? 0.35 : 0);
        mesh.position.z += ((mesh.userData.home.z + liftTo) - mesh.position.z) * 0.12;
        var twist = mesh === hovered ? 0.08 : 0;
        mesh.rotation.z += (twist - mesh.rotation.z) * 0.12;
      });
      renderer.render(scene, camera);
    }
    loop();
    stage._revampPaperStop = function () {
      running = false;
      cancelAnimationFrame(frame);
      renderer.dispose();
    };
  }

  function start() {
    if (reduced || narrow) return;
    var stage = document.querySelector("[data-revamp-paper]");
    if (!stage) return;
    var buttons = Array.prototype.slice.call(document.querySelectorAll("[data-kb-id]"));
    if (!buttons.length) return;
    var observer = new IntersectionObserver(function (entries) {
      if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
      observer.disconnect();
      loadThree()
        .then(function (THREE) {
          if (!THREE) return;
          boot(THREE, stage, buttons);
        })
        .catch(function () {});
    }, { rootMargin: "200px" });
    observer.observe(stage);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
