import { labelDomains } from "./labels.js?v=cd4424fcf399";
import { setupMotion } from "./motion.js";

const atlas = document.querySelector(".atlas");
const map = atlas.querySelector(".atlas-map");
const scenes = [...map.querySelectorAll(".atlas-domains a")];
labelDomains(atlas, scenes);
const links = [...atlas.querySelectorAll("a[data-domain]")];
const summary = atlas.querySelector(".atlas-go");
const counts = [...atlas.querySelectorAll(".atlas-counts b")];
const totals = counts.map(node => node.textContent);
const all = summary.querySelector("span").textContent;
const focusClip = map.querySelector("#atlas-focus use");
const zoom = map.querySelector(".atlas-zoom use");
const glint = map.querySelector(".atlas-glint");
const amount = map.querySelector(".atlas-number");
const scope = map.querySelector(".atlas-scope");
const allTasks = amount.textContent;
const allDomains = scope.textContent;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const motion = setupMotion(atlas, reduced);
let selected = null;
let touch = false;
let magnify;

function select(id) {
  if (selected === id) return;
  selected = id;
  const scene = scenes.find(link => link.dataset.domain === id);
  for (const link of links) link.classList.toggle("current", link.dataset.domain === id);
  map.classList.toggle("has-domain", !!scene);
  motion.select(id);
  const split = scene ? scene.dataset.counts.split(" ") : totals;
  counts.forEach((node, i) => {
    if (node.textContent === split[i]) return;
    node.textContent = split[i];
    if (motion.enabled()) node.classList.add("changed");
  });
  amount.textContent = scene ? scene.querySelector(".total").textContent : allTasks;
  scope.textContent = scene ? scene.querySelector(".short").textContent : allDomains;
  summary.href = scene ? scene.getAttribute("href") : "./tasks/#domains";
  summary.querySelector("span").textContent = scene
    ? scene.querySelector("tspan").textContent + " · " + amount.textContent + "\u00a0tasks"
    : all;
  if (!scene) {
    glint.style.transform = "";
    return;
  }

  // Zoom only the photograph. Its label, the eye and the other scenes remain registered.
  const path = scene.querySelector("path");
  focusClip.setAttribute("href", "#" + path.id);
  const label = scene.querySelector("text");
  const x = Number(label.getAttribute("x"));
  const y = Number(label.getAttribute("y")) < 445 ? 130 : 760;
  zoom.style.setProperty("--x", x + "px");
  zoom.style.setProperty("--y", y + "px");
  if (motion.enabled()) {
    magnify?.cancel();
    magnify = zoom.animate([{ transform: "scale(1)" }, { transform: "scale(1.075)" }],
      { duration: 520, easing: "cubic-bezier(.2,.75,.2,1)", fill: "forwards" });
    glint.style.transform = "translate(" + (x - 870) * .039 + "px," + (y - 445) * .055 + "px)";
  }
}

for (const count of counts) {
  count.addEventListener("animationend", () => count.classList.remove("changed"));
}
map.querySelector(".atlas-core").addEventListener("pointerenter", event => {
  if (event.pointerType !== "touch") select(null);
});
for (const link of links) {
  const id = link.dataset.domain;
  link.addEventListener("pointerenter", event => {
    if (event.pointerType === "touch") return;
    touch = false;
    select(id);
  });
  link.addEventListener("focus", () => { if (!touch) select(id); });
  // On touch, preview first. A second tap or the summary follows the native link.
  link.addEventListener("click", event => {
    if (touch && selected !== id && event.detail !== 0) {
      event.preventDefault();
      select(id);
    }
  });
}
atlas.addEventListener("pointerdown", event => {
  touch = event.pointerType === "touch";
  if (!event.target.closest("a,button")) select(null);
});
atlas.addEventListener("pointerleave", event => {
  if (event.pointerType !== "touch" && !map.querySelector("a:focus-visible")) select(null);
});
atlas.addEventListener("focusout", event => {
  if (!atlas.contains(event.relatedTarget)) select(null);
});
atlas.addEventListener("keydown", event => {
  if (event.key === "Escape") select(null);
});
document.addEventListener("pointerdown", event => {
  if (!atlas.contains(event.target)) select(null);
});
