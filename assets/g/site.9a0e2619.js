/* Interaction layer. Text is already opaque in CSS; this file only moves it. */
(function () {
  "use strict";

  var reduceQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  var desktopQ = window.matchMedia("(min-width: 811px)");
  var fineQ = window.matchMedia("(hover: hover) and (pointer: fine)");
  var phoneQ = window.matchMedia("(max-width: 767px)");
  var coarseQ = window.matchMedia("(pointer: coarse)");

  var reduce = reduceQ.matches;
  var lenis = null;
  var triggers = [];
  var heroLoop = 0;
  var cursorRAF = 0;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  document.documentElement.classList.add("js");
  if (reduce) document.documentElement.classList.add("is-reduce");

  function track(name) {
    try {
      if (typeof window.va === "function") window.va("event", { name: name });
    } catch (err) { /* analytics is optional */ }
  }

  function seen() {
    try { return sessionStorage.getItem("cs-seen") === "1"; } catch (err) { return false; }
  }
  function markSeen() {
    try { sessionStorage.setItem("cs-seen", "1"); } catch (err) { /* private mode */ }
  }

  /* ---------- Loader ---------- */
  function bootLoader(done) {
    var loader = $("#loader");
    var home = document.body.getAttribute("data-page") === "home";
    document.documentElement.classList.add("is-hero-in");
    if (loader) { loader.hidden = true; loader.setAttribute("aria-hidden", "true"); }
    markSeen();
    done();
    return;
    if (!loader || !home || reduce) {
      document.documentElement.classList.add("is-hero-in");
      done();
      return;
    }
    if (seen()) {
      document.documentElement.classList.add("is-hero-in");
      done();
      return;
    }
    loader.hidden = false;
    loader.setAttribute("aria-hidden", "true");
    var count = $("#loader-count");
    var progress = 0;
    var display = 0;
    var start = performance.now();
    var cap = phoneQ.matches ? 2000 : 2500;
    var finished = false;
    function bump(v) { progress = Math.max(progress, v); }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { bump(1); });
    } else bump(1);
    if (document.readyState === "complete") bump(1);
    var critical = $(".hero");
    if (critical) bump(0.35);

    function finish() {
      if (finished) return;
      finished = true;
      if (count) count.textContent = "100";
      document.documentElement.classList.add("is-hero-in");
      loader.classList.add("is-leaving");
      var closed = false;
      function gone() {
        if (closed) return;
        closed = true;
        loader.hidden = true;
        markSeen();
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { done(); });
        });
      }
      loader.addEventListener("transitionend", gone);
      setTimeout(gone, 860);
    }

    setTimeout(finish, cap);
    function frame(now) {
      if (finished) return;
      var elapsed = now - start;
      var target = elapsed >= cap ? 1 : progress;
      display += (target - display) * 0.35;
      if (progress >= 1) display = 1;
      if (count) count.textContent = String(Math.min(100, Math.round(display * 100)));
      if (progress >= 1 || elapsed >= cap) finish();
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Smooth scroll ---------- */
  function smoothOn() {
    return !reduce && desktopQ.matches && !coarseQ.matches && window.Lenis;
  }
  function setupLenis() {
    if (lenis) { lenis.destroy(); lenis = null; document.documentElement.classList.remove("lenis", "lenis-smooth"); }
    if (!smoothOn()) return;
    lenis = new window.Lenis({
      lerp: 0.1,
      smoothWheel: true,
      syncTouch: false,
      autoRaf: false,
      stopInertiaOnNavigate: true
    });
    window.__lenis = lenis;
    lenis.on("scroll", function () {
      if (window.ScrollTrigger) window.ScrollTrigger.update();
    });
    if (window.gsap) {
      window.gsap.ticker.add(function (time) { if (lenis) lenis.raf(time * 1000); });
      window.gsap.ticker.lagSmoothing(0);
    } else {
      function raf(t) { if (!lenis) return; lenis.raf(t); requestAnimationFrame(raf); }
      requestAnimationFrame(raf);
    }
    document.addEventListener("click", onAnchor);
  }
  function onAnchor(event) {
    var a = event.target.closest("a[href^='#']");
    if (!a) return;
    var id = a.getAttribute("href").slice(1);
    if (!id) return;
    var el = document.getElementById(id);
    if (!el) return;
    if (a.closest(".process__tabs") && desktopQ.matches && !reduce && window.ScrollTrigger) return;
    event.preventDefault();
    var top = el.getBoundingClientRect().top + window.scrollY - 88;
    if (lenis) lenis.scrollTo(top, { lerp: 0.1 });
    else window.scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" });
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  }

  /* ---------- Cursor ---------- */
  function setupCursor() {
    if (reduce || !fineQ.matches || !desktopQ.matches) return;
    var root = document.createElement("div");
    root.className = "cursor";
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = '<div class="cursor__dot"></div><div class="cursor__pill"><span></span></div>';
    document.body.appendChild(root);
    var dot = root.querySelector(".cursor__dot");
    var pill = root.querySelector(".cursor__pill");
    var label = pill.querySelector("span");
    var x = 0, y = 0, cx = 0, cy = 0, on = false;
    var state = "";
    document.addEventListener("pointermove", function (e) {
      x = e.clientX; y = e.clientY; on = true;
      var t = e.target.closest("[data-cursor]");
      var next = t ? t.getAttribute("data-cursor") : "";
      if (next !== state) {
        state = next;
        var map = { drag: "DRAG", open: "OPEN", close: "CLOSE", scroll: "SCROLL", type: "TYPE" };
        if (map[state]) {
          label.textContent = map[state];
          root.classList.add("is-pill");
          root.classList.toggle("is-action", false);
        } else if (state === "action") {
          root.classList.remove("is-pill");
          root.classList.add("is-action");
        } else {
          root.classList.remove("is-pill", "is-action");
        }
      }
    });
    function loop() {
      cx += (x - cx) * 0.22;
      cy += (y - cy) * 0.22;
      if (on) {
        dot.style.transform = "translate3d(" + cx + "px," + cy + "px,0)";
        pill.style.transform = "translate3d(" + cx + "px," + cy + "px,0) translate(-50%,-50%)";
      }
      cursorRAF = requestAnimationFrame(loop);
    }
    loop();
  }

  /* ---------- Nav ---------- */
  function setupNav() {
    var nav = $(".nav");
    if (!nav) return;
    var btn = $(".nav__menu");
    var panel = $("#nav-panel");
    function closeMenu() {
      nav.classList.remove("is-open");
      if (btn) btn.setAttribute("aria-expanded", "false");
    }
    if (btn && panel) {
      btn.addEventListener("click", function () {
        var open = !nav.classList.contains("is-open");
        nav.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      panel.addEventListener("click", function (e) {
        if (e.target.closest("a, button")) closeMenu();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeMenu();
      });
      document.addEventListener("pointerdown", function (e) {
        if (!nav.contains(e.target)) closeMenu();
      });
      window.addEventListener("scroll", function () { if (nav.classList.contains("is-open")) closeMenu(); }, { passive: true });
    }
    var links = nav.querySelector(".nav__links");
    var actions = nav.querySelector(".nav__actions");
    function apply() {
      if (document.body.getAttribute("data-page") !== "home") {
        nav.setAttribute("data-state", "compact");
        if (links) links.inert = false;
        return;
      }
      if (!desktopQ.matches) {
        nav.setAttribute("data-state", "hero");
        if (links) links.inert = false;
        return;
      }
      var cover = $(".page-cover");
      var stage = $(".stage");
      var coverTop = cover ? cover.getBoundingClientRect().top : 1;
      var stageBottom = stage ? stage.getBoundingClientRect().bottom : 99999;
      var footerReveal = stageBottom < window.innerHeight + 8;
      var state = "hero";
      if (footerReveal) state = "hidden";
      else if (coverTop <= 0) state = "compact";
      nav.setAttribute("data-state", state);
      var hide = state === "hidden";
      if (links) links.inert = hide;
      if (actions) actions.inert = hide;
      var brand = $(".nav__brand");
      var menu = $(".nav__menu");
      if (brand) brand.inert = hide;
      if (menu) menu.inert = hide;
    }
    apply();
    window.addEventListener("scroll", apply, { passive: true });
    window.addEventListener("resize", apply);
  }

  /* ---------- Hero shader ---------- */
  function setupHero() {
    var canvas = $("#hero-gl");
    if (!canvas) return;
    var gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) { canvas.hidden = true; return; }
    var vs = "attribute vec2 a;void main(){gl_Position=vec4(a,0.0,1.0);}";
    var fs = [
      "precision mediump float;",
      "uniform vec2 uRes;uniform float uTime;uniform vec2 uPtr;",
      "void main(){",
      "  vec2 uv=gl_FragCoord.xy/uRes;",
      "  float shift=uPtr.x;",
      "  vec3 col=vec3(0.027,0.031,0.047);",
      "  for(int i=0;i<5;i++){",
      "    float fi=float(i);",
      "    float cx=0.42+fi*0.11+sin(uTime*0.17+fi*1.3)*0.025+shift;",
      "    float w=0.012+fi*0.003;",
      "    float band=exp(-pow((uv.x-cx)/w,2.0));",
      "    float flick=0.45+0.55*sin(uTime*0.35+fi*1.7+uv.y*4.0);",
      "    float fade=smoothstep(0.05,0.55,uv.x)*smoothstep(1.0,0.15,uv.y);",
      "    col+=vec3(0.12,0.28,0.72)*band*flick*fade*0.85;",
      "  }",
      "  vec2 g=abs(fract(gl_FragCoord.xy/26.0)-0.5);",
      "  float dotg=smoothstep(0.07,0.02,length(g));",
      "  col+=vec3(dotg)*0.035;",
      "  gl_FragColor=vec4(col,1.0);",
      "}"
    ].join("");
    function shader(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.hidden = true; return; }
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uRes = gl.getUniformLocation(prog, "uRes");
    var uTime = gl.getUniformLocation(prog, "uTime");
    var uPtr = gl.getUniformLocation(prog, "uPtr");
    var ptr = { x: 0, y: 0 };
    var running = true;
    var dprCap = phoneQ.matches ? 1.5 : 2;
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      var w = canvas.clientWidth || window.innerWidth;
      var h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize();
    window.addEventListener("resize", resize);
    if (!reduce && fineQ.matches) {
      window.addEventListener("pointermove", function (e) {
        var rect = canvas.getBoundingClientRect();
        var dx = (e.clientX - rect.left) / rect.width - 0.5;
        ptr.x = Math.max(-1, Math.min(1, dx)) * (12 / Math.max(rect.width, 1));
      }, { passive: true });
    }
    var startT = performance.now();
    var renderer = "";
    var dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) renderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "";
    var softwareGL = /SwiftShader|llvmpipe|softpipe|Software/i.test(renderer);
    var lastDraw = 0;
    function draw(now) {
      if (!running) return;
      var minGap = phoneQ.matches ? 48 : 32;
      if (!softwareGL && now - lastDraw < minGap) { heroLoop = requestAnimationFrame(draw); return; }
      lastDraw = now;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reduce || softwareGL ? 0.8 : (now - startT) / 1000);
      gl.uniform2f(uPtr, reduce || softwareGL ? 0 : ptr.x, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (reduce || softwareGL) { running = false; return; }
      heroLoop = requestAnimationFrame(draw);
    }
    draw(startT);
    var hero = $(".hero");
    if (hero && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        var vis = entries[0].isIntersecting && !document.hidden;
        if (vis && !running && !reduce) { running = true; requestAnimationFrame(draw); }
        if (!vis) running = false;
      });
      io.observe(hero);
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) running = false;
      else if (!reduce) { running = true; requestAnimationFrame(draw); }
    });
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); canvas.hidden = true; });
  }

  /* ---------- Fray ---------- */
  function setupFray() {
    if (reduce || !desktopQ.matches) return;
    [[".page-cover", "top"], [".stage", "bottom"]].forEach(function (pair) {
      var host = $(pair[0]);
      if (!host) return;
      var fray = document.createElement("div");
      fray.className = "fray fray--" + pair[1];
      fray.setAttribute("aria-hidden", "true");
      var bits = "";
      for (var i = 0; i < 18; i++) bits += "<i></i>";
      fray.innerHTML = bits;
      host.appendChild(fray);
    });
    var top = $(".fray--top");
    var bottom = $(".fray--bottom");
    var cover = $(".page-cover");
    var stage = $(".stage");
    function paint() {
      if (cover && top) {
        var r = cover.getBoundingClientRect();
        var p = 1 - Math.min(1, Math.max(0, r.top / window.innerHeight));
        var wave = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
        $all("i", top).forEach(function (el, i) {
          var wobble = 0.65 + 0.35 * Math.sin(i * 1.3);
          el.style.setProperty("--sx", String(wave * wobble));
        });
      }
      if (stage && bottom) {
        var b = stage.getBoundingClientRect().bottom;
        var reveal = 1 - Math.min(1, Math.max(0, b / window.innerHeight));
        var wave2 = Math.sin(Math.min(1, reveal) * Math.PI);
        $all("i", bottom).forEach(function (el, i) {
          var wobble = 0.6 + 0.4 * Math.cos(i);
          el.style.setProperty("--sx", String(wave2 * wobble));
        });
        var footer = $(".site-footer .wrap");
        if (footer) footer.style.transform = "translate3d(0," + ((1 - reveal) * 40) + "px,0)";
      }
    }
    window.addEventListener("scroll", function () { requestAnimationFrame(paint); }, { passive: true });
    paint();
  }

  /* ---------- Globe ---------- */
  function setupGlobe() {
    var host = $("#globe");
    if (!host) return;
    var canvas = host.querySelector("canvas");
    var ctx = canvas.getContext("2d");
    var rot = -20;
    var vel = reduce ? 0 : 0.08;
    var tilt = 18;
    var dragging = false;
    var lastX = 0;
    var land = [];
    var pins = [
      { name: "India", lat: 28.6, lon: 77.2, origin: true },
      { name: "United States", lat: 39.8, lon: -98.5 },
      { name: "Mexico", lat: 23.6, lon: -102.5 },
      { name: "Canada", lat: 56.1, lon: -106.3 },
      { name: "Australia", lat: -25.3, lon: 133.8 },
      { name: "Brazil", lat: -14.2, lon: -51.9 },
      { name: "United Kingdom", lat: 54.0, lon: -2.5 }
    ];
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = host.clientWidth;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = canvas.width;
      canvas.style.width = w + "px";
      canvas.style.height = w + "px";
    }
    resize();
    window.addEventListener("resize", resize);
    function project(lat, lon) {
      var λ = (lon + rot) * Math.PI / 180;
      var φ = lat * Math.PI / 180;
      var t = tilt * Math.PI / 180;
      var x = Math.cos(φ) * Math.sin(λ);
      var y = Math.sin(φ);
      var z = Math.cos(φ) * Math.cos(λ);
      var y2 = y * Math.cos(t) - z * Math.sin(t);
      var z2 = y * Math.sin(t) + z * Math.cos(t);
      return { x: x, y: y2, z: z2 };
    }
    function draw() {
      var w = canvas.width;
      var r = w * 0.38;
      var cx = w / 2, cy = w / 2;
      ctx.clearRect(0, 0, w, w);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(20,22,28,0.35)";
      ctx.lineWidth = Math.max(1, w / 500);
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      for (var lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        var started = false;
        for (var lon = -180; lon <= 180; lon += 6) {
          var p = project(lat, lon);
          if (p.z < 0) { started = false; continue; }
          var sx = cx + p.x * r, sy = cy - p.y * r;
          if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = "rgba(20,22,28,0.13)";
        ctx.stroke();
      }
      land.forEach(function (ring) {
        ctx.beginPath();
        var on = false;
        for (var i = 0; i < ring.length; i++) {
          var p = project(ring[i][1], ring[i][0]);
          if (p.z <= 0.02) { on = false; continue; }
          var sx = cx + p.x * r, sy = cy - p.y * r;
          if (!on) { ctx.moveTo(sx, sy); on = true; } else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = "rgba(20,22,28,0.55)";
        ctx.lineWidth = Math.max(1, w / 700);
        ctx.stroke();
      });
      var origin = pins[0];
      pins.slice(1).forEach(function (pin) {
        ctx.beginPath();
        var moved = false;
        for (var t = 0; t <= 1; t += 0.04) {
          var lat = origin.lat + (pin.lat - origin.lat) * t;
          var lon = origin.lon + (pin.lon - origin.lon) * t;
          var lift = Math.sin(t * Math.PI) * 12;
          var p = project(lat + lift * 0.15, lon);
          if (p.z <= 0) { moved = false; continue; }
          var sx = cx + p.x * r, sy = cy - p.y * r;
          if (!moved) { ctx.moveTo(sx, sy); moved = true; } else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = "rgba(47,111,237,0.85)";
        ctx.lineWidth = Math.max(1.2, w / 500);
        ctx.stroke();
      });
      pins.forEach(function (pin) {
        var p = project(pin.lat, pin.lon);
        if (p.z <= 0) return;
        ctx.beginPath();
        ctx.arc(cx + p.x * r, cy - p.y * r, pin.origin ? w / 90 : w / 140, 0, Math.PI * 2);
        ctx.fillStyle = pin.origin ? "#14161c" : "#2f6fed";
        ctx.fill();
      });
      ctx.restore();
    }
    var raf = 0;
    var spinning = false;
    function tick() {
      if (!spinning) return;
      if (!dragging) rot += vel;
      vel *= 0.985;
      if (Math.abs(vel) < 0.002) vel = reduce ? 0 : 0.04;
      if (reduce) vel = 0;
      draw();
      if (!reduce) raf = requestAnimationFrame(tick);
      else spinning = false;
    }
    function setSpin(on) {
      var next = on && !reduce;
      if (next && !spinning) { spinning = true; tick(); return; }
      spinning = next;
      if (!spinning) draw();
    }
    host.addEventListener("pointerdown", function (e) {
      dragging = true; lastX = e.clientX; vel = 0;
      host.setPointerCapture(e.pointerId);
    });
    host.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX;
      lastX = e.clientX;
      if (Math.abs(dx) > 0) vel = dx * 0.35;
      rot += dx * 0.35;
    });
    function endDrag() { dragging = false; }
    host.addEventListener("pointerup", endDrag);
    host.addEventListener("pointercancel", endDrag);
    host.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { rot -= 8; vel = 0; e.preventDefault(); }
      if (e.key === "ArrowRight") { rot += 8; vel = 0; e.preventDefault(); }
    });
    var loaded = false;
    function ensureLand() {
      if (loaded) return;
      loaded = true;
      fetch(host.getAttribute("data-land")).then(function (r) { return r.json(); }).then(function (data) {
        land = data;
      }).catch(function () { land = []; }).finally(function () {
        var fb = host.querySelector(".globe__fallback");
        if (fb) fb.hidden = true;
        setSpin(true);
      });
    }
    if ("IntersectionObserver" in window) {
      var gio = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { ensureLand(); setSpin(true); }
        else spinning = false;
      }, { rootMargin: "200px" });
      gio.observe(host);
    } else ensureLand();
  }

  /* ---------- Marquee drag ---------- */
  function setupMarquee() {
    var track = $(".marquee__track");
    if (!track || reduce) return;
    var drag = false, start = 0, origin = 0, current = 0;
    track.addEventListener("pointerdown", function (e) {
      drag = true; start = e.clientX; origin = current;
      track.style.animation = "none";
    });
    window.addEventListener("pointermove", function (e) {
      if (!drag) return;
      current = origin + (e.clientX - start);
      track.style.transform = "translate3d(" + current + "px,0,0)";
    });
    window.addEventListener("pointerup", function () { drag = false; });
  }

  /* ---------- Ruler ---------- */
  function setupRuler() {
    var track = $(".ruler__track");
    var nums = $(".ruler__nums");
    if (!track) return;
    var canvas = $("#works-canvas");
    function place(x) {
      track.style.transform = "translate3d(" + x + "px,0,0)";
      if (nums) nums.style.transform = "translate3d(" + x + "px,0,0)";
    }
    window.addEventListener("scroll", function () {
      if (canvas && canvas.dataset.dragged === "1") return;
      place(-(window.scrollY * 0.15) % 240);
    }, { passive: true });
    window.addEventListener("works-pan", function (e) { place(-e.detail.x * 0.2); });
  }

  /* ---------- Works canvas ---------- */
  function setupCanvas() {
    var root = $("#works-canvas");
    if (!root) return;
    var world = root.querySelector(".canvas__world");
    var cards = $all(".wcard", world);
    var count = $("#works-count");
    if (phoneQ.matches || reduce || !desktopQ.matches) {
      root.addEventListener("scroll", function () {
        if (!count || !cards.length) return;
        var i = Math.round(root.scrollLeft / Math.max(cards[0].offsetWidth, 1));
        count.textContent = String(Math.min(cards.length, i + 1)).padStart(2, "0");
      }, { passive: true });
      return;
    }
    var positions = cards.map(function (card, i) {
      var col = i % 4;
      var row = Math.floor(i / 4);
      return { x: col * 300 + (row % 2) * 70, y: row * 230 + (col % 2) * 28 };
    });
    var minX = 0, maxX = 1100, minY = 0, maxY = 700;
    positions.forEach(function (p) { maxX = Math.max(maxX, p.x + 280); maxY = Math.max(maxY, p.y + 220); });
    var ox = 40, oy = 30, vx = 0, vy = 0, drag = false, lx = 0, ly = 0;
    function layout() {
      var w = root.clientWidth, h = root.clientHeight;
      cards.forEach(function (card, i) {
        var p = positions[i];
        var x = ((p.x + ox) % (maxX)) ;
        if (x < -200) x += maxX;
        var y = p.y + oy;
        card.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      });
      var nearest = 0, best = 1e9;
      cards.forEach(function (card, i) {
        var box = card.getBoundingClientRect();
        var rootBox = root.getBoundingClientRect();
        var dx = (box.left + box.width / 2) - (rootBox.left + rootBox.width / 2);
        if (Math.abs(dx) < best) { best = Math.abs(dx); nearest = i; }
      });
      if (count) count.textContent = String(nearest + 1).padStart(2, "0");
      window.dispatchEvent(new CustomEvent("works-pan", { detail: { x: ox } }));
      root.dataset.dragged = "1";
    }
    layout();
    root.addEventListener("pointerdown", function (e) {
      if (e.target.closest("a")) return;
      drag = true; lx = e.clientX; ly = e.clientY; vx = 0; vy = 0;
      root.setPointerCapture(e.pointerId);
    });
    root.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      vx = dx; vy = dy;
      ox += dx; oy += dy * 0.4;
      layout();
    });
    root.addEventListener("pointerup", function () { drag = false; });
    root.addEventListener("keydown", function (e) {
      var step = 80;
      if (e.key === "ArrowLeft") { ox += step; layout(); e.preventDefault(); }
      if (e.key === "ArrowRight") { ox -= step; layout(); e.preventDefault(); }
      if (e.key === "ArrowUp") { oy += 40; layout(); e.preventDefault(); }
      if (e.key === "ArrowDown") { oy -= 40; layout(); e.preventDefault(); }
    });
    function coast() {
      if (drag || reduce) return;
      if (Math.abs(vx) < 0.4 && Math.abs(vy) < 0.4) return;
      ox += vx; oy += vy * 0.4; vx *= 0.92; vy *= 0.92; layout();
      requestAnimationFrame(coast);
    }
    root.addEventListener("pointerup", coast);
  }

  /* ---------- Capability progress ---------- */
  function setupCaps() {
    var scroller = $(".caps__grid");
    var bar = $(".caps__progress span");
    if (!scroller || !bar) return;
    function tick() {
      var max = scroller.scrollWidth - scroller.clientWidth;
      bar.style.width = (max <= 0 ? 100 : (scroller.scrollLeft / max) * 100) + "%";
    }
    scroller.addEventListener("scroll", tick, { passive: true });
    tick();
    scroller.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { scroller.scrollBy({ left: 280, behavior: reduce ? "auto" : "smooth" }); e.preventDefault(); }
      if (e.key === "ArrowLeft") { scroller.scrollBy({ left: -280, behavior: reduce ? "auto" : "smooth" }); e.preventDefault(); }
    });
    if (!reduce && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) entry.target.classList.add("is-in");
        });
      }, { threshold: 0.3 });
      $all(".cap").forEach(function (el, i) { el.style.transitionDelay = (i * 70) + "ms"; io.observe(el); });
    } else {
      $all(".cap").forEach(function (el) { el.classList.add("is-in"); });
    }
  }

  /* ---------- Drawer ---------- */
  function setupDrawer() {
    var drawer = $("#drawer");
    if (!drawer) return;
    var panel = drawer.querySelector(".drawer__panel");
    var steps = $all(".step", drawer);
    var index = 0;
    var last = null;
    var progress = drawer.querySelector(".progress span");
    var counter = $("#drawer-count");
    var title = $("#drawer-title");

    var titles = ["What brings you here?", "Where are you at?", "What’s the timeline?", "How should I reply?"];
    function show(i) {
      index = i;
      steps.forEach(function (step, n) { step.hidden = n !== i; });
      if (progress) progress.style.width = ((i + 1) / steps.length * 100) + "%";
      if (counter) counter.textContent = (i + 1) + " of " + steps.length;
      if (title) title.textContent = titles[i] || title.textContent;
      if (!coarseQ.matches) {
        var field = steps[i].querySelector("input, textarea, button");
        if (field) field.focus();
      }
      writePreview();
    }
    function open(trigger) {
      last = trigger || document.activeElement;
      drawer.hidden = false;
      document.body.style.overflow = "hidden";
      if (lenis) lenis.stop();
      show(0);
      track("work_with_me_open");
      var closeBtn = drawer.querySelector("button[data-close-drawer]");
      if (closeBtn) closeBtn.focus();
    }
    function close() {
      drawer.hidden = true;
      document.body.style.overflow = "";
      if (lenis) lenis.start();
      if (last && last.focus) last.focus();
    }
    $all("[data-open-drawer]").forEach(function (btn) {
      btn.addEventListener("click", function () { open(btn); });
    });
    drawer.addEventListener("click", function (e) {
      if (e.target.closest("[data-close-drawer]")) close();
    });
    document.addEventListener("keydown", function (e) {
      if (drawer.hidden) return;
      if (e.key === "Escape") { close(); return; }
      if (e.key !== "Tab") return;
      var nodes = $all("a, button, input, textarea, select", panel).filter(function (n) {
        return !n.closest("[hidden]");
      });
      if (!nodes.length) return;
      var first = nodes[0], lastNode = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { lastNode.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === lastNode) { first.focus(); e.preventDefault(); }
    });
    function selected(name) {
      return $all("input[name='" + name + "']:checked", drawer).map(function (n) { return n.value; });
    }
    function writePreview() {
      var box = $("#drawer-preview");
      if (!box) return;
      var name = ($("#d-name") && $("#d-name").value.trim()) || "—";
      var email = ($("#d-email") && $("#d-email").value.trim()) || "—";
      var company = ($("#d-company") && $("#d-company").value.trim()) || "";
      var message = ($("#d-message") && $("#d-message").value.trim()) || "";
      var lines = [
        "Hi Chandan — this is " + name + ".",
        "Engagement: " + (selected("engagement").join(", ") || "—") + ".",
        "Context: " + (selected("context")[0] || "—") + (company ? " (" + company + ")" : "") + ".",
        "Timeline: " + (selected("timeline")[0] || "—") + ".",
        message ? "Note: " + message : "",
        "Reply to: " + email,
        "Sent from the website."
      ].filter(Boolean);
      box.textContent = lines.join("\n");
    }
    drawer.addEventListener("input", writePreview);
    drawer.addEventListener("change", function (e) {
      var label = e.target.closest(".chips-input label");
      if (!label) return;
      var input = label.querySelector("input");
      if (input && input.type === "radio") {
        $all("input[name='" + input.name + "']", drawer).forEach(function (n) {
          n.closest("label").classList.toggle("is-on", n.checked);
        });
      } else if (input) label.classList.toggle("is-on", input.checked);
    });
    function fail(id, msg) {
      var el = document.getElementById(id);
      if (!el) return;
      el.hidden = !msg;
      el.textContent = msg || "";
    }
    function validate(step) {
      if (step === 0) {
        var ok = selected("engagement").length > 0;
        fail("err-engagement", ok ? "" : "Pick at least one option.");
        if (!ok) { var f = drawer.querySelector("input[name='engagement']"); if (f) f.focus(); }
        return ok;
      }
      if (step === 3) {
        var name = $("#d-name");
        var email = $("#d-email");
        var nameOk = name.value.trim().length > 0;
        var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
        fail("err-name", nameOk ? "" : "Add your name.");
        fail("err-email", emailOk ? "" : "Add a valid email.");
        if (!nameOk) { name.focus(); return false; }
        if (!emailOk) { email.focus(); return false; }
        return true;
      }
      return true;
    }
    $all("[data-next]", drawer).forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!validate(index)) return;
        if (index < steps.length - 1) show(index + 1);
      });
    });
    $all("[data-back]", drawer).forEach(function (btn) {
      btn.addEventListener("click", function () { if (index > 0) show(index - 1); });
    });
    var send = $("#send-email");
    if (send) {
      send.addEventListener("click", function (e) {
        if (!validate(3)) { e.preventDefault(); return; }
        var body = $("#drawer-preview").textContent;
        var subject = "Work with me — " + (selected("engagement")[0] || "hello");
        send.href = "mailto:chandan004sharma@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
        track("work_with_me_complete");
        track("email_click");
      });
    }
    var li = $("#send-linkedin");
    if (li) li.addEventListener("click", function () { track("linkedin_click"); track("work_with_me_complete"); });
    var copy = $("#copy-email");
    if (copy) copy.addEventListener("click", function () {
      var text = "chandan004sharma@gmail.com";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { copy.textContent = "Copied"; });
      }
    });
    if (location.search.indexOf("modal=contact") !== -1) open($(".nav__cta"));
  }

  /* ---------- Cases ---------- */
  function setupCases() {
    var sheet = $("#case-sheet");
    var articles = $all(".case");
    if (!articles.length) return;
    function fill(article) {
      if (!sheet) return;
      var copy = article.querySelector(".case__copy");
      if (copy) sheet.innerHTML = copy.innerHTML;
    }
    function enhance() {
      var on = desktopQ.matches && !reduce;
      document.documentElement.classList.toggle("is-enhanced", on);
      if (on && articles[0]) fill(articles[0]);
    }
    enhance();
    window.addEventListener("resize", enhance);
    if ("IntersectionObserver" in window && sheet) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          articles.forEach(function (a) { a.classList.remove("is-active"); });
          entry.target.classList.add("is-active");
          if (desktopQ.matches) fill(entry.target);
        });
      }, { rootMargin: "-45% 0px -45% 0px", threshold: 0 });
      articles.forEach(function (a) { io.observe(a); });
    }
    $all(".see-more").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("aria-controls");
        var dialog = document.getElementById(id);
        if (!dialog) return;
        var open = dialog.hidden;
        $all(".sheet").forEach(function (s) { s.hidden = true; });
        dialog.hidden = !open;
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        if (open) {
          if (lenis) lenis.stop();
          var close = dialog.querySelector("[data-close-sheet]");
          if (close) close.focus();
        } else if (lenis) lenis.start();
      });
    });
    document.addEventListener("click", function (e) {
      var close = e.target.closest("[data-close-sheet]");
      if (!close) return;
      var dialog = close.closest(".sheet");
      dialog.hidden = true;
      var btn = document.querySelector("[aria-controls='" + dialog.id + "']");
      if (btn) { btn.setAttribute("aria-expanded", "false"); btn.focus(); }
      if (lenis) lenis.start();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      $all(".sheet").forEach(function (s) {
        if (!s.hidden) {
          s.hidden = true;
          var btn = document.querySelector("[aria-controls='" + s.id + "']");
          if (btn) btn.focus();
        }
      });
    });
  }

  /* ---------- Quiz ---------- */
  function setupQuiz() {
    $all(".quiz__card").forEach(function (card) {
      var btn = card.querySelector("[data-reveal]");
      var box = card.querySelector(".quiz__reveal");
      if (!btn || !box) return;
      btn.addEventListener("click", function () {
        var picked = card.querySelector("input:checked");
        var err = card.querySelector(".quiz__err");
        if (!picked) {
          if (err) err.hidden = false;
          return;
        }
        if (err) err.hidden = true;
        box.hidden = false;
        var note = box.querySelector("[data-for]");
        $all("[data-answer]", box).forEach(function (p) {
          p.hidden = p.getAttribute("data-answer") !== picked.value;
        });
      });
    });
  }

  /* ---------- Odometer ---------- */
  function setupOdo() {
    var nodes = $all("[data-odo]");
    if (!nodes.length) return;
    function build(el) {
      if (el.dataset.rolled === "1" || reduce) return;
      el.dataset.rolled = "1";
      var raw = el.getAttribute("data-odo");
      var suffix = el.getAttribute("data-suffix") || "";
      var reels = document.createElement("span");
      reels.className = "odo__reels";
      reels.setAttribute("aria-hidden", "true");
      raw.split("").forEach(function (ch) {
        if (ch === ",") {
          var comma = document.createElement("span");
          comma.className = "odo__comma";
          comma.textContent = ",";
          reels.appendChild(comma);
          return;
        }
        var slot = document.createElement("span");
        slot.className = "odo__slot";
        var col = document.createElement("span");
        var digit = Number(ch);
        var seq = "";
        for (var n = 0; n <= digit; n++) seq += "<i>" + n + "</i>";
        col.innerHTML = seq;
        col.style.transition = "transform 900ms var(--ease-out)";
        col.style.transform = "translateY(0)";
        slot.appendChild(col);
        reels.appendChild(slot);
        requestAnimationFrame(function () {
          col.style.transform = "translateY(" + (-digit) + "em)";
        });
      });
      if (suffix) {
        var s = document.createElement("span");
        s.className = "odo__suffix";
        s.textContent = suffix;
        reels.appendChild(s);
      }
      var sr = el.querySelector(".odo__sr");
      el.querySelector(".odo__value").appendChild(reels);
      if (sr) sr.classList.add("visually-hidden");
    }
    if (!("IntersectionObserver" in window) || reduce) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting && entry.intersectionRatio > 0.6) build(entry.target);
      });
    }, { threshold: [0.6] });
    nodes.forEach(function (n) { io.observe(n); });
  }

  /* ---------- Process ---------- */
  function setupProcess() {
    var pin = $(".process__pin");
    if (!pin) return;
    var cards = $all(".pcard");
    var tabs = $all(".process__tabs a");
    function settleAll() { cards.forEach(function (c) { c.classList.add("is-settled"); }); }
    if (reduce || !desktopQ.matches || !window.gsap || !window.ScrollTrigger) {
      settleAll();
      tabs.forEach(function (tab, i) {
        tab.addEventListener("click", function () {
          tabs.forEach(function (t) { t.removeAttribute("aria-current"); });
          tab.setAttribute("aria-current", "true");
        });
      });
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var id = entry.target.id;
            tabs.forEach(function (t) {
              t.toggleAttribute("aria-current", t.getAttribute("href") === "#" + id);
            });
          });
        }, { rootMargin: "-40% 0px -40% 0px" });
        cards.forEach(function (c) { io.observe(c); });
      }
      return;
    }
    window.gsap.registerPlugin(window.ScrollTrigger);
    document.documentElement.classList.add("is-motion");
    function renderProcess(progress) {
      var p = progress * (cards.length - 1);
      cards.forEach(function (card, i) {
        var d = i - p;
        var x = d * 92;
        var sink = d < 0 ? Math.max(d, -0.9) : 0;
        var scale = 1 + sink * 0.06;
        card.style.transform = "translate3d(" + x + "%," + (sink * -10) + "px,0) scale(" + scale + ")";
        card.style.zIndex = String(20 + Math.round((1 - Math.abs(d)) * 10));
        card.classList.toggle("is-settled", d < 0.35);
        var num = card.querySelector(".pcard__num");
        if (num) num.style.transform = "translate3d(" + (d * 8) + "px,0,0)";
      });
      var active = Math.max(0, Math.min(cards.length - 1, Math.round(p)));
      tabs.forEach(function (t, i) {
        if (i === active) t.setAttribute("aria-current", "true");
        else t.removeAttribute("aria-current");
      });
    }
    var st = window.ScrollTrigger.create({
      trigger: pin,
      start: "top top",
      end: "+=300%",
      pin: true,
      scrub: 0.6,
      anticipatePin: 1,
      onUpdate: function (self) { renderProcess(self.progress); }
    });
    renderProcess(0);
    triggers.push(st);
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function (e) {
        e.preventDefault();
        var span = st.end - st.start;
        var y = st.start + ((i + 0.5) / cards.length) * span;
        if (lenis) lenis.scrollTo(y, { lerp: 0.1 });
        else window.scrollTo({ top: y, behavior: "smooth" });
      });
    });
  }

  /* ---------- FAQ ---------- */
  function setupFaq() {
    function sync(btn) {
      var panel = document.getElementById(btn.getAttribute("aria-controls"));
      if (panel) panel.inert = btn.getAttribute("aria-expanded") !== "true";
    }
    $all(".faq__item button").forEach(function (btn) {
      sync(btn);
      btn.addEventListener("click", function () {
        var open = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", open ? "false" : "true");
        sync(btn);
      });
    });
  }

  /* ---------- Wordmark ---------- */
  function setupWordmark() {
    var mark = $(".wordmark");
    if (!mark || reduce || !fineQ.matches) return;
    var canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    mark.classList.add("is-canvas");
    var text = mark.getAttribute("data-text") || mark.textContent.trim() || "Chandan Sharma";
    mark.textContent = "";
    mark.setAttribute("aria-label", text);
    mark.appendChild(canvas);
    var py = 0.5;
    function paint() {
      var w = mark.clientWidth;
      var size = Math.max(48, Math.min(w / 8.2, 168));
      var h = size * 1.05;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.font = "600 " + size + "px Instrument Sans, sans-serif";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#f4f1ea";
      ctx.fillText(text, 0, 4);
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000";
      var y = 0;
      while (y < h) {
        var dist = Math.abs(y / h - py);
        var thickness = 2;
        var gap = 4 + (1 - Math.min(1, dist * 2.2)) * 10;
        ctx.fillRect(0, y + thickness, w, gap);
        y += thickness + gap;
      }
      ctx.globalCompositeOperation = "source-over";
    }
    paint();
    window.addEventListener("resize", paint);
    mark.addEventListener("pointermove", function (e) {
      var r = mark.getBoundingClientRect();
      py = (e.clientY - r.top) / Math.max(r.height, 1);
      requestAnimationFrame(paint);
    });
  }

  /* ---------- Reveals ---------- */
  function setupReveals() {
    var nodes = $all(".reveal");
    if (!nodes.length) return;
    if (reduce || !("IntersectionObserver" in window)) {
      nodes.forEach(function (n) { n.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) entry.target.classList.add("is-in"); });
    }, { threshold: 0.25 });
    nodes.forEach(function (n) { io.observe(n); });
  }

  /* ---------- Analytics clicks ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (href.indexOf("Chandan_Sharma_CV.pdf") !== -1) track("cv_download");
    if (href.indexOf("case-studies/") !== -1) track("case_open");
    if (href.indexOf("mailto:") === 0) track("email_click");
    if (href.indexOf("linkedin.com") !== -1) track("linkedin_click");
    if (href.indexOf("lumenhaus.app") !== -1) track("lumenhaus_click");
  });

  function loadScript(src) {
    return new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
  }

  function start() {
    var home = document.body.getAttribute("data-page") === "home";
    var desktopMotion = !reduce && desktopQ.matches;
    var ready = Promise.resolve(true);
    if (home && desktopMotion && !window.gsap) {
      ready = loadScript("/assets/g/vendor-gsap-3.12.7.min.js")
        .then(function () { return loadScript("/assets/g/vendor-scrolltrigger-3.12.7.min.js"); })
        .then(function () { return loadScript("/assets/g/vendor-flip-3.12.7.min.js"); })
        .then(function () { return loadScript("/assets/g/vendor-lenis-1.1.18.min.js"); });
    } else if (!home && desktopMotion && !window.Lenis) {
      ready = loadScript("/assets/g/vendor-lenis-1.1.18.min.js");
    }
    ready.then(bootMotion);
  }

  function bootMotion() {
    setupLenis();
    setupCursor();
    setupNav();
    setupHero();
    setupFray();
    setupGlobe();
    setupMarquee();
    setupRuler();
    setupCanvas();
    setupCaps();
    setupDrawer();
    setupCases();
    setupQuiz();
    setupOdo();
    setupProcess();
    setupFaq();
    setupWordmark();
    setupReveals();
  }

  bootLoader(start);

  reduceQ.addEventListener("change", function () { window.location.reload(); });

  document.addEventListener("click", function (event) {
    if (reduceQ.matches) return;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var a = event.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return;
    var path = url.pathname;
    var story = /\/case-studies\/[^/]+\.html$/.test(path) || /\/about\/?$/.test(path);
    var home = path === "/" || /\/index\.html$/.test(path);
    var here = /\/case-studies\/[^/]+\.html$/.test(location.pathname) || /\/about\/?$/.test(location.pathname);
    if (!story && !(home && here)) return;
    event.preventDefault();
    var titles = {
      "hp-field-service-ai.html": "How do we help field technicians act faster with AI they can trust?",
      "stryker-field-logistics.html": "How do field reps run robotic surgery logistics inside the hospital?",
      "points-marketplace-foundational.html": "What should a loyalty program look like for young learners?"
    };
    var file = path.split("/").pop();
    var title = a.getAttribute("data-tx") || titles[file] || (/\/about\/?$/.test(path) ? "Teacher first. Then scale. Then stakes." : "AI people can trust.");
    try { sessionStorage.setItem("cs-tx", title); } catch (err) {}
    var wash = document.createElement("div");
    wash.className = "tx";
    wash.setAttribute("aria-hidden", "true");
    wash.innerHTML = '<p class="tx__title"></p>';
    wash.querySelector(".tx__title").textContent = title;
    document.body.appendChild(wash);
    requestAnimationFrame(function () { wash.classList.add("is-in"); });
    window.setTimeout(function () { location.href = url.href; }, 700);
  });
})();
