(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce) document.documentElement.classList.add("is-motion");
  document.documentElement.classList.add("cs-ready");

  var h1 = document.querySelector("h1");
  if (document.documentElement.classList.contains("is-tx")) {
    window.setTimeout(function () {
      document.documentElement.classList.add("is-tx-out");
      window.setTimeout(function () {
        document.documentElement.classList.remove("is-tx", "is-tx-out");
        if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus(); }
      }, reduce ? 0 : 480);
    }, reduce ? 0 : 500);
  } else if (h1 && !location.hash) {
    h1.setAttribute("tabindex", "-1");
  }

  var index = document.querySelector(".cs-index");
  var bar = document.querySelector(".cs-index__bar");
  var thin = document.querySelector(".cs-progress span");
  var links = index ? [].slice.call(index.querySelectorAll("a")) : [];
  function go(id) {
    var el = document.getElementById(id);
    if (!el) return;
    var top = el.getBoundingClientRect().top + window.scrollY - 96;
    if (window.__lenis && !reduce) window.__lenis.scrollTo(top);
    else window.scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" });
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  }
  links.forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = (a.getAttribute("href") || "").slice(1);
      if (!id) return;
      e.preventDefault();
      go(id);
    });
  });
  var sections = links.map(function (a) { return document.getElementById((a.getAttribute("href") || "").slice(1)); }).filter(Boolean);
  function onScroll() {
    var y = window.scrollY;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var p = Math.min(1, Math.max(0, y / max));
    if (bar) bar.style.width = (p * 100) + "%";
    if (thin) thin.style.width = (p * 100) + "%";
    var line = document.querySelector("ol.ab-time");
    if (line && !reduce) line.style.setProperty("--line", String(p));
    var current = sections[0];
    sections.forEach(function (s) { if (s.getBoundingClientRect().top < 140) current = s; });
    links.forEach(function (a) {
      var on = current && a.getAttribute("href") === "#" + current.id;
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    var atmo = document.querySelector(".cs-atmo");
    if (atmo && !reduce) {
      atmo.style.setProperty("--ax", (18 + p * 40) + "%");
      atmo.style.setProperty("--bx", (80 - p * 30) + "%");
    }
  }
  window.addEventListener("scroll", function () { window.requestAnimationFrame(onScroll); }, { passive: true });
  onScroll();

  var gal = document.querySelector(".cs-gal");
  var pos = document.querySelector(".cs-gal__pos");
  if (gal && pos) {
    var figs = [].slice.call(gal.querySelectorAll("figure"));
    function mark() {
      var mid = gal.scrollLeft + gal.clientWidth / 2;
      var best = 0;
      var dist = 1e9;
      figs.forEach(function (f, i) {
        var c = f.offsetLeft + f.offsetWidth / 2;
        var d = Math.abs(c - mid);
        if (d < dist) { dist = d; best = i; }
        if (!reduce) {
          var img = f.querySelector("img");
          if (img) {
            var travel = Math.max(-8, Math.min(8, ((c - mid) / gal.clientWidth) * 8));
            img.style.transform = "translate3d(" + travel + "%,0,0)";
          }
        }
      });
      pos.textContent = (best + 1) + " / " + figs.length;
    }
    gal.addEventListener("scroll", function () { window.requestAnimationFrame(mark); }, { passive: true });
    mark();
  }

  var light = document.querySelector(".cs-light");
  if (light && typeof light.showModal === "function") {
    document.querySelectorAll(".cs-zoom").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var fig = btn.closest("figure");
        var img = fig.querySelector("img");
        var cap = fig.querySelector("figcaption");
        light.querySelector("img").src = img.currentSrc || img.src;
        light.querySelector("img").alt = img.alt;
        light.querySelector("p").textContent = cap ? cap.textContent : "";
        light.showModal();
      });
    });
    light.addEventListener("click", function (e) { if (e.target === light) light.close(); });
    light.querySelector(".cs-light__x").addEventListener("click", function () { light.close(); });
  }

  if (!reduce) {
    document.querySelectorAll("[data-count]").forEach(function (el) {
      var end = Number(el.getAttribute("data-count"));
      if (!isFinite(end)) return;
      var t0 = 0;
      function step(now) {
        if (!t0) t0 = now;
        var k = Math.min(1, (now - t0) / 700);
        var v = Math.round(end * k);
        el.textContent = String(v);
        if (k < 1) requestAnimationFrame(step);
        else el.textContent = el.getAttribute("data-final");
      }
      var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { io.disconnect(); requestAnimationFrame(step); }
      }, { threshold: 0.6 });
      io.observe(el);
    });
  }
})();
