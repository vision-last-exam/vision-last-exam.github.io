// A mark per task, in the same order as the colors around the iris.
export function labelDomains(atlas, scenes) {
  const map = atlas.querySelector(".atlas-map");
  const directory = atlas.querySelector(".directory");
  const colors = ["var(--perception)", "var(--tracking)", "var(--decoding)"];
  // Optical centres account for the fan shape and the widths of the longer names.
  const centres = [193,533,779,978,1216,1547,193,537,797,1028,1273,1564];
  const compact = matchMedia("(max-width: 879px)");

  function svg(parent, tag, attributes, text) {
    const node = document.createElementNS(map.namespaceURI, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }
  for (const [i, link] of scenes.entries()) {
    const name = link.querySelector("tspan").textContent;
    const n = link.querySelector(".total").textContent;
    const up = i < 6;
    const group = svg(link, "g", {class:"ruler", "aria-hidden":true,
      transform:"translate("+centres[i]+" "+(up ? 0 : 890)+")"});
    const w = [370,290,190,200,256,340,360,304,188,240,216,340][i];
    svg(group, "rect", {x:-w/2, y:up ? -78 : -48, width:w, height:126, fill:"transparent"});
    svg(group, "text", {x:0, y:up ? -31 : 56}, name);
    const key = svg(group, "g", {transform:"translate(0 "+(up ? 3 : -3)+")"});

    const item = document.createElement("a");
    item.href = link.getAttribute("href");
    item.dataset.domain = link.dataset.domain;
    item.setAttribute("aria-label", link.getAttribute("aria-label"));
    const title = document.createElement("span"), value = document.createElement("b");
    title.textContent = name;
    value.textContent = n;
    item.append(title,value);
    const ticks = svg(item,"svg",{class:"small-scale", width:n*5, height:7, "aria-hidden":true});
    directory.append(item);

    const left = -(7.5*n + 10 + 14*n.length)/2;
    let col = 0;
    link.dataset.counts.split(" ").forEach((count, j) => {
      for (let k=0; k<count; k++) {
        svg(key, "rect", {x:left+7.5*col, y:-8, width:4.8, height:16, rx:1.4, fill:colors[j]});
        svg(ticks, "rect", {x:5*col, y:0, width:3.3, height:7, rx:.8, fill:colors[j]});
        col++;
      }
    });
    svg(key,"text",{class:"task-total", x:left+7.5*col+8, y:8}, n);
  }

  // Keep just one set of links in the tab order, including on resize.
  function fit() {
    atlas.classList.toggle("compact", compact.matches);
    map.setAttribute("viewBox", compact.matches ? "0 0 1740 890" : "0 -78 1740 1046");
    for (const scene of scenes) scene.setAttribute("tabindex", compact.matches ? "-1" : "0");
    map.querySelector(".atlas-domains").setAttribute("aria-hidden", String(compact.matches));
  }
  fit();
  atlas.classList.add("labelled");
  compact.addEventListener("change", fit);
}
