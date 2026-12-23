// Tab navigation

(function () {
  var pages = Array.prototype.slice.call(document.querySelectorAll(".tab-page"));
  var links = Array.prototype.slice.call(document.querySelectorAll(".topnav a[data-tab]"));
  if (!pages.length) return;

  function pageByName(name) {
    for (var i = 0; i < pages.length; i++) {
      if (pages[i].getAttribute("data-page") === name) return pages[i];
    }
    return null;
  }

  // mobile tab strip
  var strip = document.querySelector(".topnav-tabs");

  var more = document.querySelector(".nav-more");

  function updateFades() {
    if (!strip) return;
    var max = strip.scrollWidth - strip.clientWidth;
    var atEnd = strip.scrollLeft >= max - 2;
    strip.classList.toggle("scrolled", strip.scrollLeft > 2);
    strip.classList.toggle("at-end", atEnd);
    if (more) {
      more.hidden = max <= 2;                       // everything fits: no arrow
      more.innerHTML = atEnd ? "&#8249;" : "&#8250;"; // ‹ back / › more
      more.setAttribute("aria-label", atEnd ? "Back to first sections" : "More sections");
    }
  }

  if (more && strip) {
    more.addEventListener("click", function () {
      var max = strip.scrollWidth - strip.clientWidth;
      var to = strip.scrollLeft >= max - 2 ? 0 : Math.min(max, strip.scrollLeft + strip.clientWidth * 0.7);
      strip.scrollTo({ left: to, behavior: "smooth" });
    });
  }

  // keep active tab in view
  function revealCurrent() {
    if (!strip || strip.scrollWidth <= strip.clientWidth) return updateFades();
    var a = strip.querySelector("a.current");
    if (!a) return updateFades(); // HOME lives outside the strip
    var left = a.offsetLeft - strip.offsetLeft;
    var right = left + a.offsetWidth;
    var pad = 32; // clear the faded edge
    if (left - pad < strip.scrollLeft) strip.scrollLeft = Math.max(0, left - pad);
    else if (right + pad > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right + pad - strip.clientWidth;
    updateFades();
  }

  if (strip) {
    strip.addEventListener("scroll", updateFades, { passive: true });
    window.addEventListener("resize", revealCurrent);
    // re-measure after fonts load
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(revealCurrent);
    window.addEventListener("load", revealCurrent);
  }

  function show(hash, scroll) {
    var name = (hash || "").replace(/^#/, "");
    var page = pageByName(name);
    var target = null;

    if (!page && name) {
      // an anchor inside some tab, e.g. #recent
      target = document.getElementById(name) || document.getElementsByName(name)[0];
      page = target ? target.closest(".tab-page") : null;
    }
    if (!page) page = pages[0];

    var current = page.getAttribute("data-page");
    document.body.setAttribute("data-tab", current);
    pages.forEach(function (p) { p.classList.toggle("is-active", p === page); });
    var navName = page.getAttribute("data-parent") || current;
    links.forEach(function (a) {
      a.classList.toggle("current", a.getAttribute("data-tab") === navName);
    });

    revealCurrent();
    document.dispatchEvent(new CustomEvent("tabchange", { detail: current }));

    if (scroll) {
      if (target) target.scrollIntoView();
      else window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  show(location.hash, false);
  // open tab at top
  window.addEventListener("load", function () {
    if (pageByName(location.hash.replace(/^#/, ""))) window.scrollTo({ top: 0, behavior: "instant" });
  });
  window.addEventListener("hashchange", function () { show(location.hash, true); });
})();

// Publication numbering
document.querySelectorAll("ul.pub-list").forEach(function (list) {
  var items = list.querySelectorAll(":scope > li");
  items.forEach(function (li, i) {
    li.setAttribute("data-label", list.dataset.prefix + (items.length - i));
  });
});

// Copy buttons
(function () {
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } finally { document.body.removeChild(ta); }
    return Promise.resolve();
  }

  document.querySelectorAll('div.content[id$="-bib-file"], div.content[id^="abstract"]').forEach(function (panel) {
    var isBib = panel.id.slice(-9) === "-bib-file";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-btn";
    btn.textContent = "Copy";
    btn.title = isBib ? "Copy BibTeX" : "Copy abstract";
    btn.addEventListener("click", function () {
      var src = isBib ? panel.querySelector("pre") : panel;
      var text = isBib
        ? src.textContent.trim() + "\n"
        : src.innerText.replace(/^(Copy|Copied!)\s*/, "").replace(/[ \t]+/g, " ").trim();
      copyText(text).then(function () {
        btn.textContent = "Copied!";
        btn.classList.add("copied");
        setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("copied"); }, 1500);
      });
    });
    panel.classList.add("has-copy");
    panel.insertBefore(btn, panel.firstChild);
  });
})();

// Close panels scrolled out of view
(function () {
  var panels = document.querySelectorAll('div.content[id$="-bib-file"], div.content[id^="abstract"]');
  var pending = false;
  function check() {
    pending = false;
    var vh = window.innerHeight;
    panels.forEach(function (panel) {
      if (panel.style.display === "none" || !panel.offsetParent) return;
      var r = panel.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) return; // still on screen
      // keep scroll position
      var anchor = document.elementFromPoint(window.innerWidth / 2, Math.min(vh - 1, 120));
      var before = anchor ? anchor.getBoundingClientRect().top : 0;
      panel.style.display = "none";
      if (anchor) {
        var shift = anchor.getBoundingClientRect().top - before;
        if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
      }
    });
  }
  window.addEventListener("scroll", function () {
    if (!pending) { pending = true; requestAnimationFrame(check); }
  }, { passive: true });
})();

// Publication entries
(function () {
  var TYPES = { J: "Journal", C: "Conference", S: "Short Paper", P: "Preprint" };
  document.querySelectorAll("ul.pub-list").forEach(function (list) {
    var prefix = list.dataset.prefix;
    list.querySelectorAll(":scope > li").forEach(function (li) {
      var venue = li.querySelector(".pub-venue");
      var box = li.querySelector(".pub-title") && li.querySelector(".pub-title").parentNode;
      if (!box) return;
      var vtext = venue ? venue.textContent : "";
      var years = vtext.match(/\b(19|20)\d{2}\b/g) || [];
      var year = years.length ? Math.max.apply(null, years.map(Number)) : "";
      li.setAttribute("data-year", year);

      // trailing commas
      [".pub-title", ".pub-authors"].forEach(function (sel) {
        var el = li.querySelector(sel);
        var last = el && el.lastChild;
        if (last && last.nodeType === 3) last.nodeValue = last.nodeValue.replace(/,\s*$/, "");
      });

      var tags = document.createElement("span");
      tags.className = "pub-tags";
      function tag(text, cls) {
        var t = document.createElement("span");
        t.className = "pub-tag" + (cls ? " " + cls : "");
        t.textContent = text;
        tags.appendChild(t);
      }
      tag(TYPES[prefix] || "", "type-" + prefix);
      var vb = venue && venue.querySelector("b");
      if (vb) {
        var v = vb.textContent.trim();
        tag(/\d{4}/.test(v) ? v : v + " " + year, "venue");
      } else if (/\(([A-Z][A-Za-z-]{1,9})\)/.test(vtext)) {
        tag(vtext.match(/\(([A-Z][A-Za-z-]{1,9})\)/)[1] + " " + year, "venue");
      } else if (/arxiv/i.test(vtext)) {
        tag("arXiv", "venue");
      }
      var award = li.querySelector(".award-note b");
      if (award) tag("★ " + award.textContent.replace(/^\S+\s+\d{4}\s+/, ""), "award");
      box.insertBefore(tags, box.firstChild);
    });
  });
})();
