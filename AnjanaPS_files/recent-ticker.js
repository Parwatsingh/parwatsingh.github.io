// Auto-scrolling "Recent!" list

document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("recentTicker");
  if (!box) return;
  var track = box.querySelector(".recent-track");
  var list = track && track.querySelector("ul");
  if (!list) return;

  var SPEED = 18; // pixels per second

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    box.classList.add("is-static");
    return;
  }

  var copy = list.cloneNode(true);
  copy.setAttribute("aria-hidden", "true");
  copy.querySelectorAll("a, button").forEach(function (el) { el.tabIndex = -1; });
  track.appendChild(copy);

  // re-measure when the tab becomes visible
  function update() {
    var h = list.offsetHeight;
    if (!h) return; // not visible right now
    if (h <= box.clientHeight) {
      box.classList.remove("is-moving");
      box.classList.add("is-static");
      copy.hidden = true;
      return;
    }
    box.classList.remove("is-static");
    copy.hidden = false;
    box.style.setProperty("--recent-dur", h / SPEED + "s");
    box.classList.add("is-moving");
  }
  update();
  window.addEventListener("resize", update);
  document.addEventListener("tabchange", update);
});
