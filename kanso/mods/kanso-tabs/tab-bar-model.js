// The tab bar's model: what each tab draws, which tabs fold behind +N, and how the project's computer stands.

/** A tab out of view whose agent waits for you carries the blocked mark; working and done carry none. */
export const tabMark = (tab) => (tab.status === "blocked" && !tab.active ? "blocked" : null);

const PHASES = { loading: "connecting", unavailable: "unreachable" };
/** connected, connecting or unreachable: a project on another computer while its layout loads, or when it cannot be read. */
export const barState = (space, machineList) => {
  if (!space?.machine) return "connected";
  const layout = (machineList ?? []).find((machine) => machine.name === space.machine)?.layout;
  return PHASES[layout] ?? "connected";
};

const spanOf = (widths, gap) => (list) => list.reduce((sum, i) => sum + (widths[i] ?? 0) + gap, -gap);

/** Which tabs show in `room`: all when they fit; else the chosen one and the first that fit beside +N, which takes `more` with its gap, the rest folded in order.
 * An unmeasured tab counts as nothing, so it draws once and is measured; an unmeasured bar (`room` null) folds nothing. */
const leadPane = (tab, ps) => ps.find((p) => p.tab === tab.id && p.program?.agent) ?? ps.find((p) => p.tab === tab.id);

export const tabName = (tab, ps = []) => {
  if (tab.named !== false) return tab.name;
  return leadPane(tab, ps)?.program?.name ?? "Terminal";
};

/** Resolve the tab's lead program (preferring an agent pane over a plain shell), falling back to a shipped Herdr icon. */
export function tabProgram(tab, ps = []) {
  const prog = leadPane(tab, ps)?.program ?? null;
  if (prog?.icon) return { icon: prog.icon, tint: Boolean(prog.tint), name: prog.name ?? "Terminal" };
  return { icon: prog?.agent ? "icons/agent.svg" : "icons/shell.svg", tint: true, name: prog?.name ?? "Terminal" };
}

/** Phone-similar width threshold where terminal/agent tabs collapse to logo-only pills. */
export const isPhoneWidth = (barWidth, threshold = 540) => barWidth !== null && barWidth !== undefined && barWidth <= threshold;

export function foldTabs({ widths, chosen, room, gap, more }) {
  const all = widths.map((_, i) => i);
  const span = spanOf(widths, gap);
  if (room === null || span(all) <= room) return { shown: all, folded: [] };
  const kept = all.filter((i) => i === chosen);
  const others = all.filter((i) => i !== chosen);
  const fits = others.filter((_, n) => span([...kept, ...others.slice(0, n + 1)]) <= room - more);
  const shown = [...kept, ...fits].toSorted((a, b) => a - b);
  return { shown, folded: all.filter((i) => !shown.includes(i)) };
}


/** A tab dragged onto another lands in its place: before it when it moves left, after it when it moves right. */
export const dropSide = (from, to) => (from > to ? "before" : "after");

export const landing = (at, id, hovered) => (hovered ? id : at === id ? null : at);

export const heldOn = (id, from, at) => id === from && Boolean(at) && at !== id;

export function dropMarks(ids, from, at) {
  const i = ids.indexOf(from), j = ids.indexOf(at);
  if (i < 0 || j < 0 || i === j) return {};
  if (dropSide(i, j) === "before") return { [ids[j]]: true };
  return j + 1 < ids.length ? { [ids[j + 1]]: true } : { [ids[j]]: "after" };
}

/** A rename waits until the tab carries the new name; "" asks Herdr for its own name, which nothing can wait for. */
export const renameWaits = (rename, tabs) => Boolean(rename?.name) && tabs.some((tab) => tab.id === rename.id && tab.name !== rename.name);

/** Whether hovering a panel door should slide its label open inline instead of showing a tooltip/popup. */
export function allowInlineReveal({ barWidth = null, room = null, minBar = 720, minRoom = 260 } = {}) {
  if (barWidth !== null && barWidth !== undefined && barWidth < minBar) return false;
  if (room !== null && room !== undefined && room < minRoom) return false;
  return true;
}

/** Fold overflowing panel doors into a compact popup menu so narrow/phone viewports never clip. */
export function foldDoors({
  doors = [],
  barWidth = null,
  activePanel = null,
  minTabRoom = 150,
  doorSide = 26,
  doorGap = 2,
  toolsCount = 2,
  fixedCount = 4,
  barPad = 16,
  barGap = 6,
} = {}) {
  if (barWidth === null || barWidth === undefined || doors.length === 0) {
    return { shown: doors, folded: [] };
  }
  const fixedWidth = fixedCount > 0 ? fixedCount * doorSide + (fixedCount - 1) * doorGap : 0;
  const toolsWidth = toolsCount * (doorSide + barGap);
  const budget = barWidth - barPad - toolsWidth - 2 * barGap - fixedWidth - minTabRoom;
  const step = doorSide + doorGap;
  const totalDoorsWidth = doors.length * doorSide + (doors.length - 1) * doorGap + (fixedCount > 0 ? doorGap : 0);
  if (totalDoorsWidth <= budget) return { shown: doors, folded: [] };

  // Reserve one slot for the compact ellipsis overflow button.
  const available = budget - step - (fixedCount > 0 ? doorGap : 0);
  const maxVisible = available >= doorSide ? Math.floor((available + doorGap) / step) : 0;
  if (maxVisible <= 0) return { shown: [], folded: doors };

  const base = doors.slice(0, maxVisible);
  const active = activePanel && !base.some((d) => d.id === activePanel) ? doors.find((d) => d.id === activePanel) : null;
  const kept = active ? [...base.slice(0, -1), active] : base;
  const keptIds = new Set(kept.map((d) => d.id));
  return { shown: kept, folded: doors.filter((d) => !keptIds.has(d.id)) };
}
