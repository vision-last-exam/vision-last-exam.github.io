const byId = id => document.getElementById(id);
const task = byId("task"), model = byId("model"), run = byId("run");
const play = byId("play"), speed = byId("speed"), seek = byId("seek");
const prev = byId("prev"), next = byId("next");
const shot = byId("shot"), pointer = byId("pointer");
let runs, steps, index, timer, started, remaining;
let rate = 1;

const text = value => typeof value === "string" && value.trim().length > 0;
function validStep(step) {
  return text(step?.action)
    && (step.observation == null || typeof step.observation === "string")
    && (step.durationMs == null || (Number.isFinite(step.durationMs) && step.durationMs > 0))
    && (step.image == null || (text(step.image) && /^[\w-]+(?:\/[\w-]+)*\.(png|webp|jpe?g)$/i.test(step.image)))
    && (step.cursor == null || (step.image && Array.isArray(step.cursor) && step.cursor.length === 2
      && step.cursor.every(n => Number.isFinite(n) && n >= 0 && n <= 1)));
}

function choices(select, labels) {
  select.replaceChildren(...labels.map(label => new Option(label, label)));
  select.disabled = labels.length < 2;
}

function chooseTask() {
  choices(model, [...new Set(runs.filter(r => r.task === task.value).map(r => r.model))]);
  chooseModel();
}

function chooseModel() {
  const matches = runs.filter(r => r.task === task.value && r.model === model.value);
  choices(run, matches.map((r, i) => r.run || String(i + 1)));
  byId("run-label").hidden = matches.length === 1;
  run.onchange = () => {
    steps = matches[run.selectedIndex].steps;
    seek.max = steps.length - 1;
    seek.disabled = play.disabled = steps.length === 1;
    goTo(0);
  };
  run.onchange();
}

function renderFrame(step) {
  byId("screen").hidden = byId("missing").hidden = true;
  if (!step.image) {
    shot.removeAttribute("src");
    return;
  }
  shot.alt = step.action;
  shot.onload = () => { byId("screen").hidden = false; };
  shot.onerror = () => { byId("missing").hidden = false; };
  pointer.hidden = !step.cursor;
  if (step.cursor) {
    pointer.style.left = step.cursor[0] * 100 + "%";
    pointer.style.top = step.cursor[1] * 100 + "%";
  }
  shot.src = step.image;
}

function goTo(i) {
  pause();
  index = i;
  const step = steps[i];
  remaining = step.durationMs ?? 3000;
  seek.value = i;
  const label = 'Step ' + (i + 1) + ' of ' + steps.length;
  seek.setAttribute("aria-valuetext", label);
  byId("position").textContent = label;
  byId("action").textContent = step.action;
  byId("observation").textContent = step.observation || "";
  byId("observation").hidden = !step.observation;
  renderFrame(step);
  prev.disabled = i === 0;
  next.disabled = i === steps.length - 1;
  play.textContent = next.disabled && i > 0 ? "Replay" : "Play";
}

function pause() {
  if (timer == null) return;
  clearTimeout(timer);
  timer = null;
  remaining = Math.max(0, remaining - (performance.now() - started) * rate);
  play.textContent = "Play";
}

function resume() {
  if (next.disabled) goTo(0);
  play.textContent = "Pause";
  started = performance.now();
  timer = setTimeout(() => {
    goTo(index + 1);
    if (!next.disabled) resume();
  }, remaining / rate);
}

task.onchange = chooseTask;
model.onchange = chooseModel;
prev.onclick = () => goTo(index - 1);
next.onclick = () => goTo(index + 1);
seek.oninput = () => goTo(seek.valueAsNumber);
play.onclick = () => timer == null ? resume() : pause();
speed.onchange = () => {
  const playing = timer != null;
  pause();
  rate = Number(speed.value);
  if (playing) resume();
};
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

async function load() {
  try {
    const response = await fetch("./runs.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Replay data unavailable");
    runs = await response.json();
    if (!Array.isArray(runs) || !runs.every(r => text(r?.task) && text(r.model)
      && (r.run == null || text(r.run)) && Array.isArray(r.steps)
      && r.steps.length && r.steps.every(validStep))) throw new Error("Invalid replay format");
    if (!runs.length) return;
    choices(task, [...new Set(runs.map(r => r.task))]);
    chooseTask();
    byId("content").classList.remove("coming-soon");
    byId("notice").hidden = true;
    byId("player").hidden = false;
  } catch (error) {
    console.error(error);
    byId("notice").classList.add("load-error");
    byId("status").textContent = "Unable to load replays";
    byId("message").hidden = false;
  }
}
load();
