/**
 * Scroll warp between major sections.
 * A monochrome sine band, original shader, drawn only while a boundary is crossing.
 * Three.js loads on demand.
 */
(function () {
  "use strict";

  var reduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector("script[data-revamp-three]");
      if (existing) {
        existing.addEventListener("load", function () { resolve(window.THREE); });
        existing.addEventListener("error", reject);
        return;
      }
      var script = document.createElement("script");
      script.src = "assets/vendor/three/wp-three-all.min.js?v=1";
      script.defer = true;
      script.setAttribute("data-revamp-three", "");
      script.onload = function () { resolve(window.THREE); };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function mount(THREE) {
    var host = document.createElement("canvas");
    host.className = "revamp-warp";
    host.setAttribute("aria-hidden", "true");
    document.body.appendChild(host);
    var renderer = new THREE.WebGLRenderer({ canvas: host, alpha: true, antialias: false, powerPreference: "low-power" });
    renderer.setPixelRatio(1);
    renderer.setSize(window.innerWidth, window.innerHeight);
    var scene = new THREE.Scene();
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    var uniforms = { uProgress: { value: 0 } };
    var material = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      uniforms: uniforms,
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }",
      fragmentShader: [
        "uniform float uProgress;",
        "varying vec2 vUv;",
        "void main(){",
        "  float band = sin((vUv.y * 14.0) + uProgress * 6.283) * 0.5 + 0.5;",
        "  float gate = smoothstep(0.0, 0.18, uProgress) * (1.0 - smoothstep(0.72, 1.0, uProgress));",
        "  vec3 paper = vec3(0.961, 0.961, 0.969);",
        "  vec3 ink = vec3(0.114, 0.114, 0.122);",
        "  vec3 color = mix(paper, ink, band * gate);",
        "  gl_FragColor = vec4(color, gate * 0.55);",
        "}",
      ].join("\n"),
    });
    var mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(mesh);
    var progress = 0;
    var live = false;

    function resize() {
      renderer.setSize(window.innerWidth, window.innerHeight);
    }
    window.addEventListener("resize", resize);

    function draw() {
      if (!live) return;
      renderer.render(scene, camera);
    }

    function setProgress(value) {
      progress = value;
      uniforms.uProgress.value = value;
      var on = value > 0.02 && value < 0.98;
      host.style.opacity = on ? "1" : "0";
      if (on) {
        live = true;
        draw();
      } else {
        live = false;
      }
    }

    if (window.ScrollTrigger && window.gsap) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      document.querySelectorAll("[data-revamp-warp]").forEach(function (el) {
        window.ScrollTrigger.create({
          trigger: el,
          start: "top 85%",
          end: "top 25%",
          onUpdate: function (self) { setProgress(self.progress); },
          onLeave: function () { setProgress(0); },
          onLeaveBack: function () { setProgress(0); },
        });
      });
    }
  }

  function start() {
    if (reduced) return;
    if (!document.querySelector("[data-revamp-warp]")) return;
    var first = document.querySelector("[data-revamp-warp]");
    var observer = new IntersectionObserver(function (entries) {
      if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
      observer.disconnect();
      loadThree().then(mount).catch(function () {});
    }, { rootMargin: "300px" });
    observer.observe(first);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
