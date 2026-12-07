/**
 * Homepage revamp interactions.
 * ANSWER KEY (for review — the page hides reasons until a choice):
 *   Q1 HP field service: value "override"
 *      Ship the diagnosis with a human override, including when the model is offline.
 *      Source: HHL CV — safe human override when offline; 1–2 visits and 3–4 days saved.
 *      Case proof: override on every suggestion; states live, partial, offline.
 *   Q2 BYJU'S earn-and-spend: value "journey"
 *      One earn-and-spend story, two currencies collapsed, before the shop scales.
 *      Source: points-marketplace case — one story for engineering before marketplace UI scaled.
 *   Q3 Stryker visit: value "beats"
 *      A beat map, then one mobile thread from arrive through close.
 *      Source: stryker case — 10 lifecycle beats, one serial thread.
 * Wrong options and why they lose are in each <details> on the page.
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ready() {
    root.classList.add("revamp-ready");
  }

  function bootLoader() {
    if (!root.classList.contains("revamp-motion") || reduced) {
      ready();
      return;
    }
    var loader = document.querySelector("[data-revamp-loader]");
    if (!loader || !window.gsap) {
      ready();
      return;
    }
    var words = loader.querySelectorAll("li");
    window.gsap
      .timeline({ onComplete: ready })
      .fromTo(words, { y: -36, opacity: 0 }, { y: 0, opacity: 0.85, stagger: 0.045, duration: 0.45, ease: "power2.out" })
      .to(words, { y: 28, opacity: 0.15, stagger: 0.03, duration: 0.45, ease: "power2.in" }, "+=0.2")
      .to(loader, { autoAlpha: 0, duration: 0.4 }, "-=0.15");
    window.setTimeout(ready, 4000);
  }

  function bootTranscript() {
    var lines = document.querySelectorAll("[data-revamp-line]");
    if (!lines.length || reduced || !window.gsap || !window.ScrollTrigger) return;
    window.gsap.registerPlugin(window.ScrollTrigger);
    lines.forEach(function (line) {
      window.gsap.to(line, {
        opacity: 1,
        y: 0,
        ease: "none",
        scrollTrigger: { trigger: line, start: "top 85%", end: "top 55%", scrub: true },
      });
    });
  }

  function bootQuiz() {
    document.querySelectorAll("[data-revamp-quiz]").forEach(function (quiz) {
      var answer = quiz.getAttribute("data-answer");
      var result = quiz.querySelector("[data-revamp-result]");
      var details = quiz.querySelector("details");
      quiz.querySelectorAll('input[type="radio"]').forEach(function (input) {
        input.addEventListener("change", function () {
          var matched = input.value === answer;
          quiz.querySelectorAll(".revamp-choice").forEach(function (label) {
            label.classList.toggle("is-match", label.contains(input) && matched);
          });
          if (result) {
            result.textContent = matched
              ? "That matches the case."
              : "The case shipped a different move. The reason is below.";
          }
          if (details) details.open = true;
        });
      });
    });
  }

  function bootKnowledge() {
    var dock = document.querySelector("[data-revamp-dock]");
    if (!dock) return;
    root.classList.add("revamp-js");
    var filter = document.querySelector("[data-revamp-filter]");
    var buttons = Array.prototype.slice.call(dock.querySelectorAll("[data-kb-id]"));
    var count = document.querySelector("[data-revamp-filter-count]");

    function detailsFor(id) {
      return document.getElementById("kb-detail-" + id);
    }

    function select(id) {
      buttons.forEach(function (button) {
        var on = button.getAttribute("data-kb-id") === id;
        button.setAttribute("aria-pressed", on ? "true" : "false");
      });
      document.querySelectorAll("[data-kb-detail]").forEach(function (panel) {
        panel.classList.toggle("is-active", panel.id === "kb-detail-" + id);
      });
      document.dispatchEvent(new CustomEvent("revamp:kb-select", { detail: { id: id } }));
    }

    function applyFilter() {
      var q = filter ? filter.value.trim().toLowerCase() : "";
      var visible = [];
      buttons.forEach(function (button) {
        var hay = (button.getAttribute("data-kb-tags") + " " + button.textContent).toLowerCase();
        var show = !q || hay.indexOf(q) !== -1;
        button.hidden = !show;
        if (show) visible.push(button.getAttribute("data-kb-id"));
      });
      if (count) count.textContent = visible.length + " tools";
      document.dispatchEvent(new CustomEvent("revamp:kb-filter", { detail: { ids: visible } }));
      if (visible.length && buttons.every(function (button) { return button.hidden || button.getAttribute("aria-pressed") !== "true"; })) {
        select(visible[0]);
      }
    }

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        select(button.getAttribute("data-kb-id"));
      });
    });

    dock.addEventListener("keydown", function (ev) {
      var items = buttons.filter(function (button) { return !button.hidden; });
      var index = items.indexOf(document.activeElement);
      if (index < 0) return;
      if (ev.key === "ArrowDown" || ev.key === "ArrowRight") {
        ev.preventDefault();
        items[(index + 1) % items.length].focus();
      } else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") {
        ev.preventDefault();
        items[(index - 1 + items.length) % items.length].focus();
      }
    });

    if (filter) filter.addEventListener("input", applyFilter);

    document.addEventListener("keydown", function (ev) {
      var key = ev.key.toLowerCase();
      if (key !== "k" || !(ev.metaKey || ev.ctrlKey) || !filter) return;
      var tag = (ev.target && ev.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || (ev.target && ev.target.isContentEditable)) {
        if (ev.target !== filter) return;
      }
      ev.preventDefault();
      filter.focus();
      filter.select();
    });

    document.querySelectorAll("[data-paper-face]").forEach(function (face) {
      if (reduced) return;
      var card = face.closest(".card, .revamp-dock__card") || face;
      card.addEventListener("pointermove", function (ev) {
        var rect = card.getBoundingClientRect();
        var px = (ev.clientX - rect.left) / rect.width - 0.5;
        var py = (ev.clientY - rect.top) / rect.height - 0.5;
        face.style.setProperty("--rx", (px * 8).toFixed(2) + "deg");
        face.style.setProperty("--ry", (-py * 6).toFixed(2) + "deg");
      });
      card.addEventListener("pointerleave", function () {
        face.style.setProperty("--rx", "0deg");
        face.style.setProperty("--ry", "0deg");
      });
    });

    var first = buttons[0];
    if (first) select(first.getAttribute("data-kb-id"));
    applyFilter();
    void detailsFor;
  }

  function bootImpact() {
    var section = document.querySelector("[data-revamp-impact]");
    if (!section || reduced || !window.gsap || !window.ScrollTrigger) return;
    if (window.matchMedia("(max-width: 800px)").matches) return;
    window.gsap.registerPlugin(window.ScrollTrigger);
    var cards = section.querySelectorAll(".revamp-library__card");
    var caption = section.querySelector("[data-revamp-impact-caption]");
    var captions = [
      "Classrooms. Teach For India, one year, a path you can count.",
      "Schools, then a product. Partner schools, then 150,000 paid learners.",
      "Learning at scale. Eight countries, one math programme.",
      "Enterprise AI. The same standard, where a wrong screen costs a visit.",
    ];
    window.ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "+=160%",
      pin: true,
      scrub: 0.7,
      onUpdate: function (self) {
        var p = self.progress;
        cards.forEach(function (card, i) {
          var spread = (i - (cards.length - 1) / 2) * (1 - p) * -12;
          card.style.transform = "translateX(" + spread + "%)";
        });
        if (!caption) return;
        var idx = Math.min(captions.length - 1, Math.floor(p * captions.length));
        if (caption.textContent !== captions[idx]) caption.textContent = captions[idx];
      },
    });
  }

  function bootGallery() {
    var gallery = document.querySelector("[data-revamp-gallery]");
    if (!gallery || reduced || !window.gsap || !window.ScrollTrigger) return;
    if (window.matchMedia("(max-width: 900px)").matches) return;
    var track = gallery.querySelector("[data-revamp-track]");
    if (!track) return;
    window.gsap.registerPlugin(window.ScrollTrigger);
    gallery.classList.add("is-horizontal");
    var map = document.getElementById("revamp-disp");
    var tween = window.gsap.to(track, {
      x: function () { return -(track.scrollWidth - window.innerWidth + 48); },
      ease: "none",
      scrollTrigger: {
        trigger: gallery,
        start: "top top",
        end: function () { return "+=" + Math.max(1, track.scrollWidth - window.innerWidth); },
        pin: true,
        scrub: 0.8,
        invalidateOnRefresh: true,
        onUpdate: function (self) {
          if (!map) return;
          var scale = Math.min(12, Math.abs(self.getVelocity()) / 500);
          map.setAttribute("scale", scale.toFixed(2));
        },
        onLeave: function () { if (map) map.setAttribute("scale", "0"); },
        onLeaveBack: function () { if (map) map.setAttribute("scale", "0"); },
      },
    });
    void tween;
  }

  function bootSwapFlag() {
    if (reduced) return;
    var tries = 0;
    var timer = window.setInterval(function () {
      tries += 1;
      var swap = document.querySelector(".revamp-bench .card-swap-container");
      if ((swap && swap._cardSwap) || tries > 40) {
        window.clearInterval(timer);
        if (swap && swap._cardSwap) root.classList.add("revamp-swap-on");
      }
    }, 80);
  }

  function bootReadBar() {
    if (!document.body.hasAttribute("data-revamp-read")) return;
    var bar = document.createElement("div");
    bar.className = "revamp-readbar";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    var label = document.querySelector("[data-revamp-beatbar]");
    function tick() {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      var p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      bar.style.width = (p * 100).toFixed(2) + "%";
      if (label) {
        var active = document.querySelector(".case-card-gallery__slide.is-active .case-card-gallery__subtitle");
        if (active && label.textContent !== active.textContent) label.textContent = active.textContent;
      }
    }
    tick();
    window.addEventListener("scroll", tick, { passive: true });
    var track = document.querySelector("[data-case-card-track]");
    if (track && label) {
      new MutationObserver(tick).observe(track, { attributes: true, subtree: true, attributeFilter: ["class"] });
    }
  }

  function bootFooter() {
    var panel = document.querySelector(".revamp-reveal__panel");
    if (!panel || reduced || !window.gsap || !window.ScrollTrigger) return;
    window.gsap.registerPlugin(window.ScrollTrigger);
    window.gsap.from(panel, {
      y: 72,
      ease: "none",
      scrollTrigger: {
        trigger: ".revamp-reveal",
        start: "top 95%",
        end: "top 45%",
        scrub: true,
      },
    });
  }

  function bootPaperFaces() {
    if (reduced) return;
    document.querySelectorAll(".revamp-dock__card").forEach(function (card) {
      card.addEventListener("pointermove", function (ev) {
        var rect = card.getBoundingClientRect();
        var px = (ev.clientX - rect.left) / rect.width - 0.5;
        var py = (ev.clientY - rect.top) / rect.height - 0.5;
        card.style.setProperty("--rx", (px * 7).toFixed(2) + "deg");
        card.style.setProperty("--ry", (-py * 5).toFixed(2) + "deg");
      });
      card.addEventListener("pointerleave", function () {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  function boot() {
    bootLoader();
    bootTranscript();
    bootQuiz();
    bootKnowledge();
    bootImpact();
    bootGallery();
    bootSwapFlag();
    bootReadBar();
    bootPaperFaces();
    bootFooter();
    window.setTimeout(function () {
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    }, 400);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
