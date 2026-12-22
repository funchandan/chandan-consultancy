/* Matrix hero lock-in, rain, dock filter, and Knowledge Bank keyboard. */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var mobile = window.matchMedia("(max-width: 767px)").matches;
  var band = document.getElementById("matrix-band");
  if (!band) return;

  var shell = document.getElementById("matrix-shell");
  var rain = document.getElementById("matrix-rain");
  var skipBtn = document.getElementById("hero-skip");
  var replayBtn = document.getElementById("hero-replay");
  var words = Array.prototype.slice.call(document.querySelectorAll("[data-buzz]"));
  var cells = Array.prototype.slice.call(document.querySelectorAll("[data-proof-cell]"));
  var formed = false;
  var rainOn = false;
  var rainVisible = true;
  var drops = [];
  var ctx = rain ? rain.getContext("2d") : null;

  function seen() {
    try { return sessionStorage.getItem("mx-seen") === "1"; } catch (e) { return false; }
  }
  function markSeen() {
    try { sessionStorage.setItem("mx-seen", "1"); } catch (e) {}
  }

  function formPanel() {
    formed = true;
    band.classList.add("is-formed");
    band.classList.remove("is-raining");
    words.forEach(function (word) { word.style.cssText = ""; });
    if (skipBtn) skipBtn.hidden = true;
    if (replayBtn) replayBtn.hidden = reduce || mobile;
    markSeen();
  }

  function sizeRain() {
    if (!rain || !ctx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = rain.clientWidth || window.innerWidth;
    var h = rain.clientHeight || window.innerHeight;
    rain.width = Math.max(1, Math.floor(w * dpr));
    rain.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cols = Math.ceil(w / 18);
    drops = [];
    for (var i = 0; i < cols; i++) drops.push(Math.random() * h);
  }

  function drawRain() {
    if (!rainOn || !rainVisible || document.hidden || !ctx || !rain) return;
    var w = rain.clientWidth;
    var h = rain.clientHeight;
    ctx.fillStyle = "rgba(7, 9, 12, 0.18)";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(62, 224, 160, 0.35)";
    ctx.font = "12px Geist Mono, monospace";
    var glyphs = "01アイウエオカキクケコ<>/+";
    for (var i = 0; i < drops.length; i++) {
      var ch = glyphs.charAt(Math.floor(Math.random() * glyphs.length));
      ctx.fillText(ch, i * 18, drops[i]);
      drops[i] = drops[i] > h && Math.random() > 0.975 ? 0 : drops[i] + 14;
    }
  }

  function startRain() {
    if (reduce || mobile || !rain) return;
    rainOn = true;
    sizeRain();
    if (window.gsap) window.gsap.ticker.add(drawRain);
    else {
      var loop = function () {
        if (!rainOn) return;
        drawRain();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }
  function stopRain() {
    rainOn = false;
    if (window.gsap) window.gsap.ticker.remove(drawRain);
  }

  function playSequence() {
    if (reduce || mobile || seen() || !window.gsap) {
      formPanel();
      if (!reduce && !mobile) startRain();
      return;
    }
    band.classList.add("is-raining");
    if (skipBtn) skipBtn.hidden = false;
    if (replayBtn) replayBtn.hidden = true;
    startRain();
    var layer = document.querySelector(".buzz-layer");
    var width = layer ? layer.clientWidth : 800;
    words.forEach(function (word, i) {
      word.style.left = (12 + i * Math.max(150, (width - 40) / words.length)) + "px";
      window.gsap.set(word, { y: -80 - i * 12, opacity: 0 });
    });
    var tl = window.gsap.timeline({
      onComplete: function () {
        if (window.Flip && cells.length) {
          words.forEach(function (word, i) {
            var slot = cells[i] && cells[i].querySelector("[data-proof-word]");
            if (!slot) return;
            window.Flip.fit(word, slot, { duration: 0.8, ease: "power2.inOut", scale: true });
          });
        }
        window.setTimeout(formPanel, 850);
      }
    });
    tl.to(words, { y: 120, opacity: 1, duration: 1.4, stagger: 0.08, ease: "power1.in" }, 0.2);
    window.setTimeout(function () { if (!formed) formPanel(); }, 3600);
  }

  function skip() {
    if (window.gsap) window.gsap.globalTimeline.clear();
    formPanel();
  }

  if (skipBtn) skipBtn.addEventListener("click", skip);
  if (replayBtn) {
    replayBtn.addEventListener("click", function () {
      try { sessionStorage.removeItem("mx-seen"); } catch (e) {}
      formed = false;
      band.classList.remove("is-formed");
      words.forEach(function (word) {
        word.style.cssText = "";
        if (window.gsap) window.gsap.set(word, { clearProps: "all" });
      });
      playSequence();
    });
  }
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && !formed) skip();
  });

  if (rain && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      rainVisible = entries[0].isIntersecting;
    }).observe(shell || band);
  }
  document.addEventListener("visibilitychange", function () {
    rainVisible = !document.hidden && rainVisible;
  });
  window.addEventListener("resize", function () { if (rainOn) sizeRain(); });

  function bootMotion() {
    if (window.gsap && window.Flip) window.gsap.registerPlugin(window.Flip);
    if (reduce || mobile) {
      band.classList.add("is-static");
      formPanel();
      return;
    }
    playSequence();
    var dock = document.getElementById("tools");
    function handoff() {
      if (!dock) return;
      var top = dock.getBoundingClientRect().top;
      band.classList.toggle("is-handoff", top < window.innerHeight * 0.55);
    }
    window.addEventListener("scroll", handoff, { passive: true });
    if (window.gsap && window.ScrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      window.ScrollTrigger.create({
        trigger: dock,
        start: "top 70%",
        end: "top 20%",
        scrub: true,
        onUpdate: handoff
      });
    }
    handoff();
  }

  function load(src) {
    return new Promise(function (resolve) {
      if (src.indexOf("gsap") !== -1 && window.gsap && src.indexOf("Flip") === -1 && src.indexOf("ScrollTrigger") === -1) {
        resolve(true); return;
      }
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
  }

  var ready = Promise.resolve(true);
  if (!reduce && !mobile) {
    ready = (window.gsap ? Promise.resolve(true) : load("/assets/g/vendor-gsap-3.12.7.min.js"))
      .then(function () { return window.ScrollTrigger ? true : load("/assets/g/vendor-scrolltrigger-3.12.7.min.js"); })
      .then(function () { return window.Flip ? true : load("/assets/g/vendor-flip-3.12.7.min.js"); });
  }
  ready.then(bootMotion);

  /* Dock filter, adapted from assets/revamp-step3.js bootKnowledge. */
  var dock = document.querySelector("[data-kb-dock]");
  var filter = document.getElementById("kb-filter");
  var count = document.getElementById("kb-count");
  var cards = Array.prototype.slice.call(document.querySelectorAll("[data-kb-card]"));
  var track = "all";
  var active = 0;

  function hay(card) {
    return (card.getAttribute("data-kb-text") || card.textContent || "").toLowerCase();
  }
  function visibleCards() {
    return cards.filter(function (card) { return !card.hidden; });
  }
  function applyFilter() {
    var q = filter ? filter.value.trim().toLowerCase() : "";
    var n = 0;
    cards.forEach(function (card) {
      var trackOk = track === "all" || card.getAttribute("data-track") === track;
      var textOk = !q || hay(card).indexOf(q) !== -1;
      var show = trackOk && textOk;
      if (track === "all" && card.getAttribute("data-default") !== "1" && !q) show = false;
      card.hidden = !show;
      if (show) n += 1;
    });
    if (count) count.textContent = n + (n === 1 ? " match" : " matches");
    active = 0;
  }
  function focusCard(i) {
    var vis = visibleCards();
    if (!vis.length) return;
    active = (i + vis.length) % vis.length;
    vis[active].querySelector("a, button") && vis[active].querySelector("a, button").focus();
  }

  document.querySelectorAll("[data-track-filter]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      track = btn.getAttribute("data-track-filter") || "all";
      document.querySelectorAll("[data-track-filter]").forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      applyFilter();
    });
  });
  if (filter) filter.addEventListener("input", applyFilter);

  document.addEventListener("keydown", function (ev) {
    var key = ev.key.toLowerCase();
    if (key === "k" && (ev.metaKey || ev.ctrlKey) && filter) {
      ev.preventDefault();
      filter.focus();
      filter.select();
    }
    if (ev.key === "Escape") {
      if (filter && document.activeElement === filter) {
        if (filter.value) { filter.value = ""; applyFilter(); }
        else filter.blur();
      }
      cards.forEach(function (card) { card.classList.remove("is-expanded"); });
    }
    if (!dock) return;
    if (ev.key === "ArrowDown" || ev.key === "ArrowRight") {
      if (document.activeElement === filter || dock.contains(document.activeElement)) {
        ev.preventDefault();
        focusCard(active + 1);
      }
    }
    if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") {
      if (document.activeElement === filter || dock.contains(document.activeElement)) {
        ev.preventDefault();
        focusCard(active - 1);
      }
    }
    if (ev.key === "Enter" && document.activeElement === filter) {
      var first = visibleCards()[0];
      var link = first && first.querySelector("a");
      if (link) { ev.preventDefault(); link.click(); }
    }
  });

  cards.forEach(function (card) {
    var expand = card.querySelector("[data-expand]");
    if (expand) {
      expand.addEventListener("click", function () {
        var open = card.classList.contains("is-expanded");
        cards.forEach(function (c) { c.classList.remove("is-expanded"); });
        if (!open) card.classList.add("is-expanded");
      });
    }
    var dl = card.querySelector("[data-download]");
    if (dl) {
      dl.addEventListener("click", function () {
        var live = document.getElementById("kb-live");
        var name = dl.getAttribute("download") || dl.textContent;
        dl.textContent = "Downloaded";
        if (live) live.textContent = name + " downloaded";
        window.setTimeout(function () { dl.textContent = dl.getAttribute("data-label") || "Download"; }, 2000);
      });
    }
  });

  applyFilter();
  if (reduce || mobile) band.classList.add("is-static");
})();
