// A single family of contours for the leaderboard and task index.
const intro = document.querySelector(".page-intro");
if (intro) {
  const ns = "http://www.w3.org/2000/svg";
  const art = document.createElementNS(ns, "svg");
  art.setAttribute("viewBox","0 0 400 146");
  art.classList.add("optics");
  art.setAttribute("aria-hidden","true");
  // The page title repeats the twelve blades of the overview without its photos.
  function strand(d, opacity, delay, rotation = 0) {
    const line = document.createElementNS(ns, "path");
    line.setAttribute("d", d);
    line.setAttribute("transform", "rotate(" + rotation + " 200 73)");
    line.setAttribute("stroke-opacity", opacity);
    line.setAttribute("pathLength", 1);
    line.style.animationDelay = delay + "ms";
    art.append(line);
  }
  for (let i=0; i<15; i++) {
    const t = i/14;
    const y = 9 + t*30;
    const end = 60 + t*26;
    const d = "M5 " + end + " C82 " + (89-12*t) + " 117 " + y + " 200 " + y
      + " S318 " + (104-48*t) + " 395 " + (146-end);
    strand(d, .55-.39*t, i*16);
    strand(d, .55-.39*t, i*16, 180);
  }
  for (let i=0; i<60; i++) {
    strand("M200 24Q218 44 215 65", i%5 ? .36 : .95, 80+i*4, i*6);
  }
  strand("M200 54a19 19 0 1 1-.01 0", .8, 150);
  intro.append(art);
}

if ("IntersectionObserver" in window) {
  const entrance = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("in-view");
      entrance.unobserve(entry.target);
    }
  },{rootMargin:"0px 0px -5% 0px",threshold:0.06});
  document.querySelectorAll(
    "#showcase, main > .graded, .lb-card, .performance, .lb-takeaways, #task-categories, .partners-band, .lanes, .cite, .sourced, .media-mix, .verification, .signoff, .vle-bank .domain"
  ).forEach(el => entrance.observe(el));
}

// Highlight the section being read without rewriting navigation history.
const bankLinks = [...document.querySelectorAll(".vle-bank nav a")];
if (bankLinks.length) {
  const items = bankLinks.map(link => [link,document.getElementById(link.hash.slice(1))]);
  let current;
  function update() {
    const visible = items.filter(([,section]) => section.offsetHeight);
    const line = Math.min(innerHeight * .32,280);
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const choice = atEnd ? visible.at(-1) :
      visible.findLast(([,section]) => section.getBoundingClientRect().top <= line) || visible[0];
    if (!choice || current === choice[0]) return;
    current?.removeAttribute("aria-current");
    current = choice[0];
    current.setAttribute("aria-current","location");
    const nav = current.closest("nav");
    if (nav.scrollHeight > nav.clientHeight) {
      const box = current.getBoundingClientRect(), menu = nav.getBoundingClientRect();
      if (box.bottom > menu.bottom) nav.scrollTop += box.bottom-menu.bottom;
      if (box.top < menu.top) nav.scrollTop -= menu.top-box.top;
    }
  }
  let frame;
  const sync = () => {
    if (!frame) frame=requestAnimationFrame(() => { frame=0; update(); });
  };
  for (const type of ["scroll","resize","hashchange"]) addEventListener(type,sync,{passive:true});
  new ResizeObserver(sync).observe(document.querySelector(".task-index"));
  sync();
}

const badge = document.querySelector(".visitor-count img");
if (badge) {
  const hide = () => { badge.closest("div").hidden = true; };
  badge.addEventListener("error",hide);
  if (badge.complete && !badge.naturalWidth) hide();
}

// Give readers at the end of any page direct routes into the benchmark.
const footer=document.querySelector('footer.foot')
if (footer) {
  const nav=document.createElement('nav')
  nav.className='chapter-nav'
  nav.setAttribute('aria-label','Explore the benchmark')
  const home=document.querySelector('.wordmark').href
  for (const [route,name] of [['#showcase','Task showcase'],['#task-categories','Visual capabilities'],['#results','Model performance'],['tasks/#domains','Task gallery'],['leaderboard/','Leaderboard'],['#citation','Citation']]) {
    const link=document.createElement('a')
    link.href=new URL(route,home)
    link.textContent=name
    nav.append(link)
  }
  footer.before(nav)
}
