// Coordinates follow the original illustration, in its 1740 × 890 viewBox.
// End each trail at the outer edge of the matching iris sector.
const routes = {
  d09: ["M290 254 C413 351 506 386 594 381", "M351 396 Q492 436 591 400"],
  d08: ["M554 140 C486 266 562 278 670 244"],
  d07: ["M734 121 L789 104 Q804 99 812 110 L856 161"],
  d03: ["M1027 97 Q961 98 956 174", "M952 122 Q981 135 975 181"],
  d04: ["M1174 161 V222 L1193 241 V281 L1152 240 H1066",
        "M1202 172 V235 L1221 254 V271 L1188 304 L1138 254 H1082"],
  d02: ["M1549 172 C1398 110 1366 458 1144 372",
        "M1548 215 C1418 302 1377 400 1150 403",
        "M1518 162 C1388 164 1331 424 1133 338"],
  d06: ["M162 596 C277 422 400 441 585 460", "M205 587 C293 435 426 470 587 476"],
  d05: ["M550 726 C395 604 425 509 637 606", "M584 692 C427 571 445 467 619 577"],
  d12: ["M789 812 Q751 779 749 704"],
  d11: ["M1098 793 H1006 L970 757 H924 L892 729"],
  d10: ["M1255 697 C1263 635 1186 577 1094 621"],
  d01: ["M1484 607 C1381 444 1241 429 1154 469",
        "M1510 585 C1405 383 1229 497 1148 502",
        "M1498 536 C1384 452 1355 581 1136 546"]
};

function draw(parent, tag, attrs) {
  const el = document.createElementNS(parent.namespaceURI, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  parent.append(el);
  return el;
}

export function setupMotion(atlas, reduced) {
  const map = atlas.querySelector(".atlas-map");
  const light = map.querySelector(".atlas-light");
  const rim = map.querySelector(".atlas-rim");
  const control = atlas.querySelector(".atlas-motion");
  const running = new Set();
  const idleOrder = ["d08", "d02", "d09", "d10", "d06", "d04", "d05", "d01"];
  let active = null, paused = false, visible = false, index = 0, timer;
  const enabled = () => !paused && !reduced.matches;

  function animate(el, frames, duration, delay = 0, easing = "linear") {
    const animation = el.animate(frames, { duration, delay, easing });
    running.add(animation);
    animation.onfinish = () => running.delete(animation);
  }

  // Sample the original curves once. The browser interpolates positions between
  // these points, so an idle page never needs a continuous JS frame callback.
  function trail(d, i) {
    const group = draw(light, "g", { opacity: 0 });
    const path = draw(group, "path", { d, fill:"none", stroke: i % 2 ? "#5be5e1" : "#ffbc50",
      "stroke-width": i ? 3 : 5, "stroke-linecap":"round" });
    const length = path.getTotalLength();
    const tail = Math.min(78, length * .34);
    path.setAttribute("stroke-dasharray", tail + " " + length);
    const spark = draw(group, "g", {});
    draw(spark, "circle", { r: i ? 14 : 24, fill:"url(#atlas-flare)" });
    draw(spark, "circle", { r: i ? 3.2 : 5.3, fill:"#fffef3", stroke:"#ce9043", "stroke-width":1 });
    const points = Array.from({ length: 42 }, (_, n) => {
      const { x, y } = path.getPointAtLength(length * n / 41);
      return { transform: "translate(" + x + "px," + y + "px)" };
    });
    return (idle, ms) => {
      const delay = i * 105;
      const peak = (idle ? .69 : 1) * (i ? .82 : 1);
      animate(group, [{opacity:0}, {opacity:peak,offset:.17}, {opacity:peak,offset:.84}, {opacity:0}], ms, delay);
      animate(path, [{strokeDashoffset:tail}, {strokeDashoffset:tail-length}], ms, delay);
      animate(spark, points, ms, delay);
    };
  }
  const trails = new Map();

  // Use the same angular step and opening angle as the 122 printed ticks.
  const step = 2 * Math.PI / Number(map.querySelector(".atlas-number").textContent);
  const marks = new Map();
  for (const sector of map.querySelectorAll(".atlas-iris a")) {
    const id = sector.dataset.domain;
    const start = sector.querySelector("path").getPointAtLength(0);
    const angle = Math.atan2(start.y, start.x);
    const n = Number(map.querySelector('#scene-' + id).parentNode.querySelector(".total").textContent);
    const row = Array.from({length:n}, (_, i) => {
      const a = angle + (i + .5) * step;
      return draw(rim, "rect", { x:262, y:-4, width:21, height:8, rx:1.6,
        transform:"rotate(" + a * 180 / Math.PI + ")", fill:"#ffda78", opacity:0 });
    });
    marks.set(id, row);
  }

  // Short, staggered physical movements. Each piece has its own local origin.
  function illustrate(id, idle) {
    const k = idle ? .46 : 1;
    function lift(el, x, y, turn, delay, ms = 900) {
      const pose = f => "translate("+x*k*f+"px,"+y*k*f+"px) rotate("+turn*k*f+"deg)";
      animate(el, [
        {transform:pose(0),easing:"cubic-bezier(.15,.68,.34,1)"},
        {transform:pose(1),offset:.43,easing:"cubic-bezier(.4,0,.2,1)"},
        {transform:pose(0)}
      ], ms, delay);
    }
    if (id === "d08") {
      const fan = [[14,-20,12],[-5,-27,-9],[-28,-14,-16],[-10,6,-9],[5,12,8],[17,8,16]];
      map.querySelectorAll(".atlas-card").forEach((card,i) => lift(card,...fan[i],44*i));
    } else if (id === "d10") {
      map.querySelectorAll(".atlas-fold").forEach((el,i) => lift(el,-6,-10,-13,86*i,740));
      lift(map.querySelector(".atlas-bird"),-17,-27,-7,98,1200);
      animate(map.querySelector(".atlas-wing"), [0,-14,23,-9,0].map(angle => ({
        transform:"rotate("+angle*k+"deg) scaleY("+(1-Math.abs(angle)*k*.012)+")",
        easing:"ease-in-out"
      })), 1120, 105);
    } else if (id === "d04") {
      lift(map.querySelector(".atlas-chip"),0,-6,-9,90,800);
    } else if (id === "d09") {
      keys.forEach((key,i) => animate(key, [{opacity:0},{opacity:.84*k},{opacity:0}], 315, 35*i));
    }
  }
  const keys = Array.from({length:12}, (_,i) => {
    // The black keys and gold key lights share the keyboard's perspective.
    const u = (i+4.45) / 23;
    const t = 1.9*u/(1+.9*u), z = 1-t;
    const at = (a,b,c,d) => a*z**3 + 3*b*z*z*t + 3*c*z*t*t + d*t**3;
    return draw(light, "line", {
      x1:at(270,460,483,654), y1:at(207,336,363,365),
      x2:at(220,403,501,654), y2:at(287,418,412,384),
      stroke:"#ffc756", "stroke-width":14-i*.54, opacity:0
    });
  });

  function play(id, idle, repeat = false) {
    if (!trails.has(id)) trails.set(id, routes[id].map(trail));
    const ms = idle ? 1320 : 680;
    trails.get(id).forEach(run => run(idle, ms));
    if (!repeat) illustrate(id, idle);
    const ticks = marks.get(id);
    ticks.forEach((tick,i) => {
      animate(tick, [{opacity:0},{opacity:idle ? .58 : 1},{opacity:0}], idle ? 510 : 360, ms*.66 + i*240/ticks.length);
    });
    if (!idle) {
      for (const scale of atlas.querySelectorAll('a.current .ruler g, a.current .small-scale')) {
        scale.querySelectorAll("rect").forEach((bar, i) => {
          animate(bar, [{transform:"scaleY(1)"},{transform:"scaleY(1.64)"},{transform:"scaleY(1)"}],
            360, i * 260/ticks.length, "ease-in-out");
        });
      }
    }
    animate(map.querySelector(".atlas-glint"), [{opacity:.6},{opacity:1},{opacity:.6}], 690, ms*.76);
  }

  // Let a lifted object settle instead of snapping back when the pointer
  // crosses the next wedge before its animation has finished.
  function clear(settle = false) {
    clearTimeout(timer);
    const poses = [];
    if (settle && enabled()) {
      for (const a of running) {
        const el = a.effect.target;
        if (!el.matches(".atlas-card, .atlas-chip, .atlas-fold, .atlas-bird, .atlas-wing")) continue;
        const transform = getComputedStyle(el).transform;
        if (transform !== "none") poses.push([el,transform]);
      }
    }
    for (const animation of running) animation.cancel();
    running.clear();
    for (const [el,transform] of poses) {
      animate(el, [{transform}, {transform:"none"}], 220, 0, "ease-out");
    }
  }
  function idle() {
    if (!enabled() || document.hidden || !visible) return;
    if (active) play(active, true, true);
    else play(idleOrder[index++ % idleOrder.length], true);
    timer = setTimeout(idle, active ? 3950 : 3250);
  }
  function prepare() {
    clear();
    if (enabled() && visible && !document.hidden) timer = setTimeout(idle, 540);
  }
  function update() {
    const label = paused ? "Play animation" : "Pause animation";
    control.setAttribute("aria-label", label);
    control.title = label;
    control.hidden = reduced.matches;
    atlas.classList.toggle("no-motion", !enabled());
    if (!enabled()) {
      atlas.getAnimations({subtree:true}).forEach(a => a.cancel());
      map.querySelector(".atlas-glint").style.transform = "";
      atlas.querySelectorAll(".changed").forEach(el => el.classList.remove("changed"));
    }
    prepare();
  }
  control.addEventListener("click", () => { paused = !paused; update(); });
  reduced.addEventListener("change", update);
  document.addEventListener("visibilitychange", prepare);
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .15;
    prepare();
  }, {threshold:.15}).observe(map);
  update();

  return {
    enabled,
    select(id) {
      active = id;
      clear(true);
      if (!enabled() || document.hidden) return;
      if (!id) {
        timer = setTimeout(idle, 1300);
        return;
      }
      timer = setTimeout(() => {
        play(id, false);
        timer = setTimeout(idle, 3500);
      }, 55);
    }
  };
}
