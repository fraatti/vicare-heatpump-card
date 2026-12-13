// Smoke tests: render demo/index.html in headless Chromium for a matrix of demo URLs and check that the
// card draws without errors. Run with `npm test` (node >= 18, Playwright + Chromium installed).
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  // local sandbox without a project node_modules
  ({ chromium } = await import("/opt/npm-tools/node_modules/playwright/index.mjs"));
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEMO = pathToFileURL(path.join(ROOT, "demo", "index.html")).href;

const MODELS = ["vitocal250a", "vitocal252a", "vitocal222s", "vitocal200a", "vitocal300g", "vitocal333g"];
const PHASES = ["heating", "defrost", "preparing_defrost", "passive_defrost", "cooling"];

// { qs, source: expected svg class, synthetic: true when the synthetic mock (24 h cycling history) is used }
const CASES = [
  { qs: "", source: "ground", synthetic: true },
  ...MODELS.flatMap((m) => ["fi", "en"].map((lang) => ({ qs: `model=${m}&lang=${lang}`, source: /^vitocal3/.test(m) ? "ground" : "air" }))),
  ...PHASES.map((ph) => ({ qs: `source=air&phase=${ph}`, source: "air", synthetic: true, phase: ph })),
  { qs: "source=ground&buffer=yes&mixer=1&circuit=radiators&heater=1", source: "ground", synthetic: true },
  { qs: "split=1", source: "ground", synthetic: true },
  { qs: "disabled=1", source: "ground", synthetic: true, disabled: true },
  // a second heating circuit (supply_temperature_2, circulation_pump_2 on the synthetic device)
  { qs: "circuits=2", source: "ground", synthetic: true, circuits: 2 },
  { qs: "circuits=2&buffer=yes&circuit=radiators&circuit2=floor&mixer2=1&lang=fi", source: "ground", synthetic: true, circuits: 2 },
  { qs: "circuits=2&mixer=1&mixer2=1&circuit2=floor&lang=de", source: "ground", synthetic: true, circuits: 2 },
  { qs: "circuits=2&buffer=yes&mixer=1&heater=1&lang=sv", source: "ground", synthetic: true, circuits: 2 },
  { qs: "circuits=2&circuit2=none", source: "ground", synthetic: true, circuits: 1 },
];

let browser;
before(async () => {
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
});

/** Open a demo URL and wait until the card has drawn its diagram and loaded its history. */
async function open(qs, viewport = { width: 1280, height: 900 }) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console.error: " + m.text());
  });
  await page.goto(DEMO + (qs ? "?" + qs : ""));
  await page.waitForFunction(() => document.querySelector("vicare-heatpump-card")?.shadowRoot?.querySelector("#dsvg"), null, { timeout: 10000 });
  // history (callWS) is async and the ResizeObserver picks the view on the next frames; give it time to settle
  await page.waitForTimeout(1200);
  return { page, errors };
}

const sr = (page, fn, arg) => page.evaluate(({ src, arg }) => {
  const root = document.querySelector("vicare-heatpump-card").shadowRoot;
  return new Function("root", "arg", "return (" + src + ")(root, arg)")(root, arg);
}, { src: fn.toString(), arg });

const svgClasses = async (page) => (await sr(page, (root) => root.querySelector("#dsvg").getAttribute("class") || "")).split(/\s+/);

describe("demo renders", { concurrency: 4 }, () => {
  for (const c of CASES) {
    test(`?${c.qs || "(synthetic 333-G)"}`, async () => {
      const { page, errors } = await open(c.qs);
      try {
        assert.ok(await sr(page, (root) => !!root.querySelector("#dsvg")), "#dsvg exists");
        const cls = await svgClasses(page);
        assert.ok(cls.includes(c.source), `svg class has '${c.source}' (got: ${cls.join(" ")})`);
        if (c.phase === "defrost") assert.ok(cls.includes("reversed"), `defrost: svg class has 'reversed' (got: ${cls.join(" ")})`);
        if (c.phase === "heating") assert.ok(cls.includes("fanon"), `air heating: svg class has 'fanon' (got: ${cls.join(" ")})`);

        // log p-h panel
        await page.click("vicare-heatpump-card >> #phbtn");
        await page.waitForTimeout(200);
        const ph = await sr(page, (root) => {
          const el = root.querySelector("#ph");
          return { hidden: el.hidden, html: el.innerHTML.length, disc: !!el.querySelector(".disc"), phass: !!el.querySelector(".phass"), msg: el.querySelector(".msg")?.textContent || null, svg: !!el.querySelector("svg") };
        });
        assert.equal(ph.hidden, false, "#ph visible after clicking #phbtn");
        assert.ok(ph.html > 0, "#ph has content");
        if (ph.msg === null) {
          assert.ok(ph.disc && ph.phass && ph.svg, "a drawn cycle has the chart, the assessment and the disclaimer");
        } else {
          // the snapshot models that are not running have no cycle to draw; the synthetic mock always has one
          assert.ok(!c.synthetic, `synthetic data should have a cycle, got message: ${ph.msg}`);
        }

        if (c.disabled) {
          const before = await sr(page, (root) => ({ btn: !!root.querySelector("#foot #fenable"), text: root.querySelector("#foot").textContent.trim() }));
          assert.ok(before.btn, "#foot has the #fenable button");
          await page.click("vicare-heatpump-card >> #fenable");
          await page.waitForFunction((t) => document.querySelector("vicare-heatpump-card").shadowRoot.querySelector("#foot").textContent.trim() !== t, before.text, { timeout: 5000 });
          const afterText = await sr(page, (root) => root.querySelector("#foot").textContent.trim());
          assert.notEqual(afterText, before.text, "foot text changes after Enable");
        }

        assert.deepEqual(errors, [], "no page errors or console errors");
      } finally {
        await page.close();
      }
    });
  }
});

describe("narrow layout (400 px)", { concurrency: 4 }, () => {
  for (const c of CASES) {
    test(`?${c.qs || "(synthetic 333-G)"}`, async () => {
      const { page, errors } = await open(c.qs, { width: 400, height: 900 });
      try {
        const r = await sr(page, (root) => {
          const svg = root.querySelector("#dsvg");
          const sb = svg.getBoundingClientRect();
          const over = [];
          for (const t of root.querySelectorAll("#diagram text")) {
            const s = t.textContent.trim();
            if (!s) continue;
            const cs = getComputedStyle(t);
            if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) continue;
            const b = t.getBoundingClientRect();
            if (b.width === 0) continue; // inside a hidden group
            // 1 px slack for sub-pixel rounding of glyph boxes
            if (b.left < sb.left - 1 || b.right > sb.right + 1) over.push(`${t.id || "?"} "${s}" [${b.left.toFixed(1)}..${b.right.toFixed(1)}] vs svg [${sb.left.toFixed(1)}..${sb.right.toFixed(1)}]`);
          }
          return { vbw: +svg.getAttribute("viewBox").split(/\s+/)[2], over };
        });
        if (c.source === "air") assert.ok(r.vbw <= 760, `air view box width <= 760 at 400 px (got ${r.vbw})`);
        assert.deepEqual(r.over, [], "no diagram text overflows the svg horizontally");
        assert.deepEqual(errors, [], "no page errors or console errors");
      } finally {
        await page.close();
      }
    });
  }
});

describe("two heating circuits", { concurrency: 4 }, () => {
  for (const c of CASES.filter((x) => x.circuits)) {
    test(`?${c.qs}`, async () => {
      const { page, errors } = await open(c.qs, { width: 1500, height: 900 });
      try {
        const q = new URLSearchParams(c.qs);
        const r = await sr(page, (root) => {
          const svg = root.querySelector("#dsvg");
          const stop = (id) => root.getElementById(id)?.getAttribute("stop-color") || null;
          const pill = (role) => {
            const p = svg.querySelector(`g.val[data-role="${role}"] rect.pill`);
            return p ? getComputedStyle(p).fill : null;
          };
          return {
            view: svg.dataset.view,
            c1: svg.querySelectorAll("#floorg :is(.csup, .floor)").length,
            c2: svg.querySelectorAll("#floorg :is(.csup2, .floor2, .rad2)").length,
            floor2: svg.querySelectorAll("#floorg .floor2").length, rad2: svg.querySelectorAll("#floorg .rad2").length,
            grad2: !!root.getElementById("floorgr2"),
            hpump: !!root.getElementById("hpump"), hpump2: !!root.getElementById("hpump2"),
            mixers: svg.querySelectorAll("#floorg .mixer").length,
            fg0: stop("fg0"), fg20: stop("fg20"), pill1: pill("circ_supply"), pill2: pill("circ_supply_2"),
            v1: root.getElementById("v_circ_supply")?.textContent || "", v2: root.getElementById("v_circ_supply_2")?.textContent || "",
          };
        });
        assert.equal(r.view, "full", "full view at 1500 px");
        assert.ok(r.c1 > 0, "circuit 1 is drawn");
        if (c.circuits === 1) {
          assert.equal(r.c2, 0, "circuit2=none draws one circuit");
          assert.equal(r.grad2, false, "no second gradient");
        } else {
          assert.ok(r.c2 > 0, "circuit 2 is drawn");
          assert.ok(r.grad2, "circuit 2 has its own gradient");
          // auto: a detected second circuit is drawn as radiators
          if ((q.get("circuit2") || "auto") === "floor") assert.ok(r.floor2 > 0 && r.rad2 === 0, "circuit 2 is a floor loop");
          else assert.ok(r.rad2 > 0 && r.floor2 === 0, "circuit 2 has radiators");
          const buf = q.get("buffer") === "yes", m1 = q.get("mixer") === "1", m2 = q.get("mixer2") === "1";
          assert.equal(r.hpump, buf || m1, "circuit 1 has its own pump with a buffer or a mixing valve");
          assert.equal(r.hpump2, buf || m2, "circuit 2 has its own pump with a buffer or a mixing valve");
          assert.equal(r.mixers, +m1 + +m2, "one mixing valve per mixed circuit");
          // the mock gives circuit 1 about 45 °C and circuit 2 about 31 °C: the circuits must differ in colour
          assert.match(r.v1, /45/, "circuit 1 supply value");
          assert.match(r.v2, /31/, "circuit 2 supply value");
          assert.ok(r.fg0 && r.fg20, "both gradients have a supply colour");
          assert.notEqual(r.fg0, r.fg20, "the circuits' supply colours differ");
          assert.ok(r.pill1 && r.pill2 && r.pill1 !== r.pill2, `the value pills differ in colour (${r.pill1} vs ${r.pill2})`);
        }
        assert.deepEqual(errors, [], "no page errors or console errors");
      } finally {
        await page.close();
      }
    });
  }
});

// Pressure sensor plausibility: ?fault=hp|lp makes one transmitter read far too low or too high, ?cycle=<min>
// fixes where "now" is in the synthetic 90 minute cycle (30: running for 26 min, 89: stopped for 39 min; only a settled run is checked).
const SENSOR = [
  { qs: "cycle=30", hp: false, lp: false },
  { qs: "cycle=89", hp: false, lp: false },
  { qs: "cycle=30&fault=hp", hp: "condensing temperature", lp: false },
  { qs: "cycle=89&fault=hp", hp: false, lp: false }, // standstill is not checked
  { qs: "cycle=30&fault=lp", hp: false, lp: "incoming brine" },
  { qs: "cycle=30&fault=lp&source=air", hp: false, lp: "outdoor air" },
  { qs: "cycle=30&fault=hp&lang=fi", hp: "Korkeapaineanturin", lp: false },
  { qs: "cycle=8&fault=hp", hp: false, lp: false }, // not settled yet
];
describe("pressure sensor plausibility", { concurrency: 4 }, () => {
  for (const c of SENSOR) {
    test(`?${c.qs}`, async () => {
      const { page, errors } = await open(c.qs);
      try {
        const main = await sr(page, (root) => {
          const el = root.getElementById("sfault");
          return { hidden: el.hidden, n: el.querySelectorAll(".sfault").length, text: el.textContent, susp: [...root.querySelectorAll("#diagram .susp")].map((e) => e.id) };
        });
        const want = [c.hp, c.lp].filter(Boolean);
        assert.equal(main.n, want.length, `number of sensor messages (${main.text})`);
        assert.equal(main.hidden, want.length === 0, "the message box is shown only with a message");
        for (const w of want) assert.ok(main.text.includes(w), `message mentions '${w}': ${main.text}`);
        assert.equal(main.susp.includes("v_tc"), !!c.hp, "tc marked suspect with a high pressure fault");
        assert.equal(main.susp.includes("v_t0"), !!c.lp, "t0 marked suspect with a low pressure fault");
        // the open p-h panel takes the message into its assessment and drops what depends on the sensor
        await page.click("vicare-heatpump-card >> #phbtn");
        await page.waitForTimeout(200);
        const ph = await sr(page, (root) => ({
          main: root.getElementById("sfault").hidden,
          n: root.querySelectorAll("#ph .phass .sfault").length,
          ids: [...root.querySelectorAll("#ph .chk .nm")].map((e) => e.textContent),
        }));
        assert.equal(ph.main, true, "the card's message box hides while the p-h panel is open");
        if (c.hp && c.qs.startsWith("cycle=30")) {
          assert.ok(ph.n >= 1, "the assessment shows the sensor message");
          assert.ok(!ph.ids.some((s) => /Subcooling|Alijäähdytys/.test(s)), `no subcooling check with a suspect high pressure sensor (${ph.ids})`);
        }
        if (c.lp) assert.ok(!ph.ids.includes("Superheat"), `no superheat check with a suspect low pressure sensor (${ph.ids})`);
        assert.deepEqual(errors, [], "no page errors or console errors");
      } finally {
        await page.close();
      }
    });
  }
});

// Other sources than ViCare (Optolink, open3e, ESPHome): on/off as 1/0 or text, pressure in 0.1 bar steps.
// ?dhw=1 ends each run with hot water (from 35 min), ?onoff=num|text reports the on/off states as 1/0 or "Warmwasser"/"Heizen".
const OTHER = [
  { qs: "cycle=40&dhw=1", mode: "dhw" },
  { qs: "cycle=40&dhw=1&onoff=num", mode: "dhw" },
  { qs: "cycle=40&dhw=1&onoff=text", mode: "dhw" },
  { qs: "cycle=20&dhw=1&onoff=text", mode: "heating" },
  { qs: "cycle=89&onoff=num", mode: "pause" },
  { qs: "cycle=30&fault=scale", mode: "heating", scale: true },
  { qs: "cycle=89&fault=scale&lang=fi", mode: "pause", scale: true },
];
describe("states from other sources", { concurrency: 4 }, () => {
  for (const c of OTHER) {
    test(`?${c.qs}`, async () => {
      const { page, errors } = await open(c.qs);
      try {
        const r = await page.evaluate(() => {
          const card = document.querySelector("vicare-heatpump-card"), root = card.shadowRoot;
          const h = card._hist?.[card._roles.dhw_charging]?.v || [];
          return { mode: card._mode(), hist: [...new Set(h)], t0: root.getElementById("v_t0")?.textContent || "", sf: root.getElementById("sfault").textContent };
        });
        assert.equal(r.mode, c.mode, "operating mode");
        if (c.qs.includes("dhw=1")) assert.deepEqual([...r.hist].sort(), ["off", "on"], "the hot water history is normalised to on/off");
        if (c.scale) {
          assert.match(r.sf, /critical pressure|kriittisen paineen/, "the scale message is shown");
          assert.ok(!r.t0.includes("°C"), `t0 is not calculated from a wrongly scaled pressure (${r.t0})`);
        } else assert.equal(r.sf, "", "no sensor message");
        assert.deepEqual(errors, [], "no page errors or console errors");
      } finally {
        await page.close();
      }
    });
  }
});

// min_layout: the smallest view the card falls back to; a wide card still gets the full view
describe("min_layout", { concurrency: 3 }, () => {
  for (const [qs, w, want] of [["", 470, "narrow"], ["minlayout=mid", 470, "mid"], ["minlayout=mid", 900, "full"], ["minlayout=full", 470, "full"], ["minlayout=narrow", 560, "narrow"], ["", 600, "narrow"]]) {
    test(`?${qs} at ${w} px`, async () => {
      const { page, errors } = await open(qs);
      try {
        await page.evaluate((w) => { const c = document.querySelector("vicare-heatpump-card"); c.style.display = "block"; c.style.width = w + "px"; }, w);
        await page.waitForTimeout(400);
        const view = await page.evaluate(() => document.querySelector("vicare-heatpump-card").shadowRoot.querySelector("#diagram svg").dataset.view);
        assert.equal(view, want);
        assert.deepEqual(errors, [], "no page errors or console errors");
      } finally {
        await page.close();
      }
    });
  }
});

// Phone view: the house side (valve, cylinder, circuits) is drawn below the refrigerant circuit
describe("phone view stacks the house side", { concurrency: 3 }, () => {
  for (const qs of ["", "circuits=2&circuit2=floor&mixer2=1&buffer=yes", "source=air"]) {
    test(`?${qs} at 380 px`, async () => {
      const { page, errors } = await open(qs);
      try {
        await page.evaluate(() => { const c = document.querySelector("vicare-heatpump-card"); c.style.display = "block"; c.style.width = "380px"; });
        await page.waitForTimeout(400);
        const r = await page.evaluate(() => {
          const root = document.querySelector("vicare-heatpump-card").shadowRoot, svg = root.querySelector("#diagram svg");
          const vis = (id) => { const e = root.getElementById(id); return !!e && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0; };
          const vb = svg.getAttribute("viewBox").split(" ").map(Number);
          const house = root.getElementById("house").getBBox ? root.getElementById("house").getBoundingClientRect() : null;
          const sr = svg.getBoundingClientRect();
          return { view: svg.dataset.view, tr: root.getElementById("house").getAttribute("transform"), tank: vis("tankg_"), floor: vis("floorg"), conn: vis("w_sc"),
            inside: house.left >= sr.left - 1 && house.right <= sr.right + 1 && house.bottom <= sr.bottom + 1, tall: vb[3] > 500 };
        });
        assert.equal(r.view, "narrow");
        assert.match(r.tr, /translate/);
        assert.ok(r.tank && r.floor && r.conn, `cylinder, circuits and connecting pipes are drawn (${JSON.stringify(r)})`);
        assert.ok(r.inside, "the house side fits inside the diagram");
        assert.ok(r.tall, "the view box holds both layers");
        assert.deepEqual(errors, [], "no page errors or console errors");
      } finally {
        await page.close();
      }
    });
  }
});

// Ground collector: borehole or horizontal loop instead of the neutral brine hairpin, in every view
describe("ground collector", { concurrency: 3 }, () => {
  for (const [qs, w, cap, from] of [
    ["collector=borehole&lang=fi", 1000, "Lämpökaivo", "Kaivolta"],
    ["collector=horizontal&lang=fi", 1000, "Vaakakeruu", "Maasta"],
    ["collector=borehole&minlayout=mid", 600, "Borehole", "From ground"],
    ["collector=borehole", 600, null, "From ground"],
    ["collector=horizontal", 380, null, "From ground"],
    ["collector=borehole&source=air", 1000, null, null],
  ]) {
    test(`?${qs} at ${w} px`, async () => {
      const { page, errors } = await open(qs);
      try {
        await page.evaluate((w) => { const c = document.querySelector("vicare-heatpump-card"); c.style.display = "block"; c.style.width = w + "px"; }, w);
        await page.waitForTimeout(400);
        const r = await page.evaluate(() => {
          const root = document.querySelector("vicare-heatpump-card").shadowRoot, svg = root.querySelector("#diagram svg");
          const deco = root.querySelector(".colldeco"), cap = root.querySelector("text.brinecap");
          const sr = svg.getBoundingClientRect(), dr = deco?.getBoundingClientRect();
          return { air: svg.classList.contains("air"), deco: !!deco, inside: !dr || (dr.right <= sr.right + 1 && dr.bottom <= sr.bottom + 1),
            cap: cap && getComputedStyle(cap).display !== "none" ? cap.textContent : null,
            from: root.querySelector('g.val[data-role="pri_supply"] .cap')?.textContent, path: root.getElementById("brinel").getAttribute("d") };
        });
        if (qs.includes("source=air")) {
          assert.equal(r.deco, false, "no collector for an air source unit");
          return;
        }
        assert.ok(r.deco, "the collector is drawn");
        assert.ok(r.inside, "the collector fits inside the diagram");
        assert.ok(r.path.startsWith("M614 220 H"), "the brine loop follows the collector");
        if (cap) assert.equal(r.cap, cap);
        if (from) assert.equal(r.from, from);
        assert.deepEqual(errors, [], "no page errors or console errors");
      } finally {
        await page.close();
      }
    });
  }
});

describe("visual editor", () => {
  test("shows the defaults and writes only what the user changes", async () => {
    const { page, errors } = await open("");
    const r = await page.evaluate(async () => {
      const Card = customElements.get("vicare-heatpump-card");
      const none = await Card.getConfigElement(); // no ha-form yet: Home Assistant's own form is used
      // a stand-in for Home Assistant's ha-form
      customElements.define("ha-form", class extends HTMLElement {});
      const ed = await Card.getConfigElement();
      const out = [];
      ed.addEventListener("config-changed", (e) => out.push(e.detail.config));
      document.body.appendChild(ed);
      ed.setConfig({ type: "custom:vicare-heatpump-card", refrigerant: "R410A", collector: "borehole", heater: "auto" });
      ed.hass = document.querySelector("vicare-heatpump-card").hass || {};
      const form = ed.querySelector("ha-form");
      const data = { ...form.data };
      // the user switches the trend off
      form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...form.data, show_trend: false } } }));
      const labels = form.schema.length;
      return { none: none === undefined, data, out, labels, fallbackDefault: Card.getConfigForm().schema[4].schema[0].default };
    });
    assert.equal(r.none, true);
    assert.equal(r.data.show_trend, true);
    assert.equal(r.data.show_info, true);
    assert.equal(r.data.language, "auto");
    assert.equal(r.data.min_layout, "narrow");
    assert.equal(r.data.source, "auto");
    assert.equal(r.data.buffer, "auto");
    assert.equal(r.data.heating_circuit, "floor");
    assert.equal(r.data.collector, "borehole");
    assert.equal(r.fallbackDefault, true);
    assert.equal(r.out.length, 1);
    assert.deepEqual(r.out[0], { type: "custom:vicare-heatpump-card", refrigerant: "R410A", collector: "borehole", heater: "auto", show_trend: false });
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("review fixes (1.13.0)", { concurrency: 3 }, () => {
  test("subcooling set by the return water is not a warning", async () => {
    const { page, errors } = await open("");
    const r = await page.evaluate(() => {
      const c = document.querySelector("vicare-heatpump-card");
      delete c._roles.subcooling;
      const ret = c._val("sec_return");
      const base = { T1: 5, t0: 0, T2: 70, p1: 8, p2: 20, est: false };
      const st = (T3, tcB) => c._assess({ ...base, T3, tcB, tc: tcB + 0.5, tcM: tcB + 0.3 }, "heating").find((x) => x.id === "subcooling").status;
      return { byReturn: st(ret + 1, ret + 11.2), notByReturn: st(ret + 5, ret + 15.2), low: st(ret + 1, ret + 1.2) };
    });
    assert.equal(r.byReturn, "ok");
    assert.equal(r.notByReturn, "warn");
    assert.equal(r.low, "bad");
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("ground source trend has its own brine panel, air source none", async () => {
    for (const [qs, n] of [["", 1], ["source=air", 0]]) {
      const { page, errors } = await open(qs);
      assert.equal(await page.evaluate(() => document.querySelector("vicare-heatpump-card").shadowRoot.querySelectorAll("#charts svg.brine").length), n, qs);
      assert.deepEqual(errors, []);
      await page.close();
    }
  });
  test("logbook markers: starts and stops in two lanes, close ones merged on a phone", async () => {
    const { page, errors } = await open("logbook=1", { width: 390, height: 900 });
    const r = await page.evaluate(() => {
      const row = document.querySelector("vicare-heatpump-card").shadowRoot.querySelector(".evrow");
      const ys = [...row.querySelectorAll("g")].map((g) => g.getAttribute("transform").split(" ")[1].replace(")", ""));
      return { lanes: [...new Set(ys)].sort(), merged: row.querySelectorAll("g[data-n]").length };
    });
    assert.deepEqual(r.lanes, ["10", "14", "6"]);
    assert.ok(r.merged > 0);
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("logbook reasons: known keys translated, raw ViCare codes shown as unknown", async () => {
    const { page, errors } = await open("logbook=1&lang=fi");
    const r = await page.evaluate(() => {
      const c = document.querySelector("vicare-heatpump-card");
      const T = (e) => c._evText(e);
      return {
        raw: T({ k: "stop", r: "Inverter_Under_voltage", c: "heating" }),
        done: T({ k: "stop", r: "dhw_done" }),
        lift: T({ k: "stop", r: "lift_limit" }),
        hyst: T({ k: "stop", r: "off_hyst", c: "heating" }),
      };
    });
    assert.equal(r.raw, "Kompressori pysähtyi (syy ei tiedossa, ViCare-koodi Inverter_Under_voltage, lämmitys)");
    assert.equal(r.done, "Kompressori pysähtyi (käyttövesi lämmitetty)");
    assert.match(r.lift, /lämpötilaeron raja, kylmäainepiirin ilmoitus 07\)$/);
    assert.equal(r.hyst, "Kompressori pysähtyi (poiskytkentähystereesi saavutettu, lämmitys)");
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("p-h level labels keep clear of the cycle points", async () => {
    for (const w of [390, 900]) {
      const { page, errors } = await open("lang=en", { width: w, height: 900 });
      const bad = await page.evaluate(async () => {
        const sr = document.querySelector("vicare-heatpump-card").shadowRoot;
        sr.getElementById("phbtn").click();
        await new Promise((r) => setTimeout(r, 300));
        const svg = sr.querySelector(".phchart svg");
        const pts = [...svg.querySelectorAll("circle.pt")].map((c) => c.getBoundingClientRect());
        const ov = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        return [...svg.querySelectorAll(".lvll")].filter((t) => pts.some((p) => ov(t.getBoundingClientRect(), p))).map((t) => t.textContent);
      });
      assert.deepEqual(bad, [], `width ${w}`);
      assert.deepEqual(errors, []);
      await page.close();
    }
  });
});

describe("diagram texts do not overlap", { concurrency: 3 }, () => {
  const CFG = ["lang=fi&collector=borehole", "lang=de&source=air", "lang=en&buffer=yes&circuits=2&mixer=1&mixer2=1&circuit2=floor", "lang=sv&circuit=radiators&heater=1"];
  for (const w of [390, 700, 1280])
    for (const qs of CFG)
      test(`${w} px ${qs}`, async () => {
        const { page, errors } = await open(qs, { width: w, height: 1000 });
        const res = await page.evaluate(() => {
          const svg = document.querySelector("vicare-heatpump-card").shadowRoot.querySelector("#dsvg");
          const vis = (el) => { for (let e = el; e && e !== svg; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return false; } return true; };
          const texts = [...svg.querySelectorAll("text")].filter((t) => t.textContent.trim() && vis(t)).map((t) => {
            const r = t.getBoundingClientRect();
            return { t: t.textContent.trim(), r: { l: r.left + 1, r: r.right - 1, t: r.top + 2, b: r.bottom - 2 } };
          }).filter((x) => x.r.r > x.r.l && x.r.b > x.r.t);
          const out = [];
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
            const a = texts[i].r, c = texts[j].r;
            if (a.l < c.r && a.r > c.l && a.t < c.b && a.b > c.t) out.push(`"${texts[i].t}" × "${texts[j].t}"`);
          }
          for (const p of [...svg.querySelectorAll("path.wl, path.rl, path.coil")].filter(vis)) {
            const L = p.getTotalLength(), m = p.getScreenCTM(), hit = new Set();
            for (let s = 0; s <= L; s += 2) {
              const q = p.getPointAtLength(s), x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f;
              for (const tx of texts) if (x > tx.r.l + 1 && x < tx.r.r - 1 && y > tx.r.t + 1 && y < tx.r.b - 1) hit.add(tx.t);
            }
            for (const t of hit) out.push(`pipe ${p.id || p.getAttribute("class")} × "${t}"`);
          }
          return out;
        });
        assert.deepEqual(res, []);
        assert.deepEqual(errors, []);
        await page.close();
      });
});

describe("log p-h chart: explanations, families, enlarge", { concurrency: 2 }, () => {
  for (const [w, qs] of [[1280, "lang=fi"], [390, "lang=en&source=air"]])
    test(`${w} px ${qs}`, async () => {
      const { page, errors } = await open(qs, { width: w, height: 1000 });
      await page.evaluate(() => document.querySelector("vicare-heatpump-card").shadowRoot.getElementById("phbtn").click());
      await page.waitForTimeout(300);
      const at = async (key) => {
        const xy = await page.evaluate((key) => {
          const c = document.querySelector("vicare-heatpump-card"), svg = c.shadowRoot.querySelector(".phsvg"), r = svg.getBoundingClientRect(), G = c._phG, k = r.width / G.W;
          const q = key === "mid23" ? [(G.pts.p2[0] + G.pts.p3[0]) / 2, G.pts.p2[1]] : G.pts[key];
          return [r.left + q[0] * k, r.top + q[1] * k];
        }, key);
        await page.mouse.move(xy[0], xy[1]);
        await page.waitForTimeout(60);
        return page.evaluate(() => document.querySelector("vicare-heatpump-card").shadowRoot.getElementById("phinfo").textContent);
      };
      assert.match(await at("p1"), /1/);
      assert.match(await at("p4"), /x [0-9][.,][0-9]{2}/);
      assert.match(await at("mid23"), /2 → 3/);
      const r = await page.evaluate(async () => {
        const sr = document.querySelector("vicare-heatpump-card").shadowRoot, wait = () => new Promise((f) => setTimeout(f, 150));
        const h0 = +sr.querySelector(".phsvg").getAttribute("height");
        sr.querySelector('[data-ph="big"]').click(); await wait();
        const h1 = +sr.querySelector(".phsvg").getAttribute("height");
        const n0 = sr.querySelectorAll(".phsvg path.isd").length;
        sr.querySelector('[data-fam="isd"]').click(); await wait();
        const n1 = sr.querySelectorAll(".phsvg path.isd").length;
        sr.querySelector('[data-ph="help"]').click(); await wait();
        return { h0, h1, n0, n1, help: sr.querySelectorAll(".phhelp li").length };
      });
      assert.ok(r.h1 > r.h0, JSON.stringify(r));
      assert.equal(r.n0, 0);
      assert.ok(r.n1 > 3);
      assert.equal(r.help, 10);
      assert.deepEqual(errors, []);
      await page.close();
    });
  test("isentropic end point matches CoolProp (R410A)", async () => {
    const { page } = await open("");
    // the card's own thermo object (R410A)
    const v = await page.evaluate(() => {
      const th = document.querySelector("vicare-heatpump-card")._thermo;
      return { e: th.isentropicTo(21.3, th.sVap(7.8, 3.1)), rho: th.dVap(7.8, 3.1) };
    });
    // CoolProp: h2s 453.47 kJ/kg, T2s 54.18 °C, rho 29.09 kg/m3
    assert.ok(Math.abs(v.e.h - 453.47) < 0.3, JSON.stringify(v));
    assert.ok(Math.abs(v.e.T - 54.18) < 0.3, JSON.stringify(v));
    assert.ok(Math.abs(v.rho - 29.09) < 0.2, JSON.stringify(v));
    await page.close();
  });
});

describe("log p-h: blends and abnormal states", { concurrency: 3 }, () => {
  test("R452B, R454B and R454C are available and match CoolProp (R454B)", async () => {
    const { page, errors } = await open("refrigerant=R454B");
    const v = await page.evaluate(() => {
      const th = document.querySelector("vicare-heatpump-card")._thermo;
      return { e: th.isentropicTo(21.3, th.sVap(7.8, 3.1)), h1: th.hVap(7.8, 3.1), rho: th.dVap(7.8, 3.1), t0: th.tDew(7.8) };
    });
    // CoolProp (R32/R1234yf 68.9/31.1 % by mass, IIR): h1 463.22, rho 25.10, h2s 496.17, T2s 58.12, t0 1.98
    assert.ok(Math.abs(v.h1 - 463.22) < 0.3 && Math.abs(v.rho - 25.1) < 0.3 && Math.abs(v.e.h - 496.17) < 0.4 && Math.abs(v.e.T - 58.12) < 0.4 && Math.abs(v.t0 - 1.98) < 0.1, JSON.stringify(v));
    assert.deepEqual(errors, []);
    await page.close();
  });
  for (const [qs, why] of [["source=air&phase=defrost", "defrost"], ["cycle=30&fault=hp", "high pressure sensor fault"]])
    test(`no energy balance or efficiency in ${why}`, async () => {
      const { page, errors } = await open(qs);
      await page.evaluate(() => document.querySelector("vicare-heatpump-card").shadowRoot.getElementById("phbtn").click());
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => { const c = document.querySelector("vicare-heatpump-card"), sr = c.shadowRoot; return { bal: !!sr.querySelector(".bal"), p2s: !!c._phG?.pts?.p2s, eta: [...sr.querySelectorAll(".phass li")].some((li) => /efficiency/i.test(li.textContent)) }; });
      assert.deepEqual(r, { bal: false, p2s: false, eta: false });
      assert.deepEqual(errors, []);
      await page.close();
    });
});

describe("every refrigerant in the demo", { concurrency: 4 }, () => {
  for (const R of ["R410A", "R32", "R290", "R134a", "R407C", "R452B", "R454B", "R454C"])
    test(R, async () => {
      const { page, errors } = await open(`cycle=30&refrigerant=${R}`);
      await page.evaluate(() => document.querySelector("vicare-heatpump-card").shadowRoot.getElementById("phbtn").click());
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const c = document.querySelector("vicare-heatpump-card"), sr = c.shadowRoot, cy = c._phG?.cy;
        return { t0: cy?.t0, tc: cy?.tc, bal: !!sr.querySelector(".bal"), bad: [...sr.querySelectorAll(".phass li.warn, .phass li.bad, .phass .sfault")].map((e) => e.textContent) };
      });
      // the same cycle in every refrigerant: evaporating about -0.7 °C, condensing about 34.8 °C, nothing flagged
      assert.ok(Math.abs(r.t0 + 0.7) < 0.6 && Math.abs(r.tc - 34.8) < 0.6, JSON.stringify(r));
      assert.equal(r.bal, true);
      assert.deepEqual(r.bad, []);
      assert.deepEqual(errors, []);
      await page.close();
    });
});

describe("blends with a glide", () => {
  test("point 4 temperature from the two-phase state; Carnot with mean temperatures (R407C)", async () => {
    const { page } = await open("cycle=30&refrigerant=R407C");
    const r = await page.evaluate(() => { const c = document.querySelector("vicare-heatpump-card"), cy = c._cycle(null); return { T4: cy.T4, h4: cy.h4, p1: cy.p1, t0M: cy.t0M, t0: cy.t0 }; });
    // CoolProp R407C at 4.5 bar, h 242.1 kJ/kg (IIR): T = -5.47 °C (the bubble point is -6.96 °C)
    assert.ok(Math.abs(r.T4 + 5.47) < 0.15, JSON.stringify(r));
    assert.ok(Math.abs(r.t0M - (r.T4 + r.t0) / 2) < 1e-9);
    await page.close();
  });
});

describe("log p-h 1.17: labels, scales, isotherms, expected COP", { concurrency: 4 }, () => {
  // text boxes inside the chart must not overlap each other or the cycle points
  const overlaps = () => {
    const svg = document.querySelector("vicare-heatpump-card").shadowRoot.querySelector("svg.phsvg");
    const txt = [...svg.querySelectorAll("text")].filter((t) => t.textContent.trim() && !t.closest(".phcur")).map((t) => ({ s: t.textContent, r: t.getBoundingClientRect() }));
    const pts = [...svg.querySelectorAll("circle.pt")].map((c) => c.getBoundingClientRect());
    const ov = (a, b, m = 1) => a.left + m < b.right && a.right - m > b.left && a.top + m < b.bottom && a.bottom - m > b.top;
    const bad = [];
    for (let i = 0; i < txt.length; i++) {
      for (let j = i + 1; j < txt.length; j++) if (ov(txt[i].r, txt[j].r)) bad.push(`${txt[i].s} × ${txt[j].s}`);
      if (pts.some((p) => ov(txt[i].r, p, 2))) bad.push(`${txt[i].s} × point`);
    }
    return bad;
  };
  for (const R of ["R410A", "R32", "R290", "R134a", "R407C", "R452B", "R454B", "R454C"])
    for (const [w, big] of [[1280, false], [1920, true], [390, false]])
      test(`${R} ${w} px${big ? " enlarged" : ""}`, async () => {
        const { page, errors } = await open(`cycle=30&lang=fi&refrigerant=${R}`, { width: w, height: 1000 });
        await page.evaluate(async (big) => {
          document.getElementById("host").style.maxWidth = "none";
          const sr = document.querySelector("vicare-heatpump-card").shadowRoot;
          sr.getElementById("phbtn").click();
          await new Promise((r) => setTimeout(r, 300));
          if (big) { sr.querySelector('[data-ph="big"]').click(); await new Promise((r) => setTimeout(r, 400)); }
        }, big);
        assert.deepEqual(await page.evaluate(overlaps), [], "overlapping labels");
        const r = await page.evaluate(() => {
          const c = document.querySelector("vicare-heatpump-card"), G = c._phG, d = G.d, th = G.th;
          const svg = c.shadowRoot.querySelector("svg.phsvg");
          // saturation temperature scale: each tick sits at the dew pressure of its temperature
          const ticks = [...svg.querySelectorAll("line.tick")].map((l, k) => {
            const y = +l.getAttribute("y1"), lab = l.nextElementSibling.textContent.replace("−", "-").replace(",", ".");
            return Math.abs(th.tDew(G.Yi(y)) - parseFloat(lab));
          });
          // tabulated isotherms (below the critical temperature) start at or above the top of the chart
          const isoTop = d.iso.filter(([T]) => T < d.tc - 1).map(([T, pts]) => [T, Math.max(...pts.map((q) => q[1])) >= G.pMax * 0.999]);
          return { ticks, isoTop, satTop: d.sat[d.sat.length - 1][0], tc: d.tc, critIn: d.crit[1] <= G.pMax, p2in: G.cy.p2 <= G.pMax, h2in: G.cy.h2 <= G.hMax };
        });
        assert.ok(r.ticks.length >= 4 && r.ticks.every((e) => e < 0.3), JSON.stringify(r.ticks));
        assert.ok(r.isoTop.every(([, ok]) => ok), JSON.stringify(r.isoTop));
        assert.ok(r.tc - r.satTop <= 1.6, `table ends at ${r.satTop}, Tc ${r.tc}`);
        assert.ok(r.critIn && r.p2in && r.h2in, JSON.stringify(r));
        assert.deepEqual(errors, []);
        await page.close();
      });
  test("expected COP = 0.5 x Carnot between supply water and source inlet; chip explanation shows the calculation", async () => {
    const { page, errors } = await open("cycle=30&lang=en");
    const r = await page.evaluate(async () => {
      const c = document.querySelector("vicare-heatpump-card"), sr = c.shadowRoot, t = c._t;
      const res = c._assess(c._cycle(t), c._mode(t), t, {});
      const v = (id) => res.find((q) => q.id === id)?.value;
      const ts = c._val("sec_supply", t), tsrc = c._val("pri_supply", t);
      sr.getElementById("phbtn").click();
      await new Promise((r) => setTimeout(r, 300));
      sr.querySelector('[data-ic="expected"]').click();
      await new Promise((r) => setTimeout(r, 150));
      return { carnot: v("carnot"), exp: v("expected"), ts, tsrc, icx: sr.querySelector(".icx")?.textContent || "" };
    });
    assert.ok(Math.abs(r.carnot - (r.ts + 273.15) / (r.ts - r.tsrc)) < 1e-9, JSON.stringify(r));
    assert.ok(Math.abs(r.exp - r.carnot * 0.5) < 1e-9);
    assert.match(r.icx, /× 0\.5 =/);
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("a click locks the pick; moving the mouse away keeps it; Esc clears", async () => {
    const { page } = await open("cycle=30&lang=en");
    const g = await page.evaluate(async () => {
      const c = document.querySelector("vicare-heatpump-card");
      c.shadowRoot.getElementById("phbtn").click();
      await new Promise((r) => setTimeout(r, 300));
      const s = c.shadowRoot.querySelector("svg.phsvg").getBoundingClientRect(), k = s.width / c._phG.W;
      return { x: s.x + c._phG.pts.p2[0] * k, y: s.y + c._phG.pts.p2[1] * k, bottom: s.bottom };
    });
    const info = () => page.evaluate(() => document.querySelector("vicare-heatpump-card").shadowRoot.getElementById("phinfo").textContent);
    await page.mouse.click(g.x, g.y);
    const a = await info();
    await page.mouse.move(g.x - 300, g.bottom + 200, { steps: 5 });
    assert.equal(await info(), a);
    assert.match(a, /Point 2/);
    await page.keyboard.press("Escape");
    assert.doesNotMatch(await info(), /Point 2/);
    await page.close();
  });
});

describe("log p-h 1.17: touch and chip arithmetic", { concurrency: 2 }, () => {
  test("a touch scroll does not pick; a tap does", async () => {
    const { page } = await open("cycle=30&lang=en", { width: 390, height: 900 });
    const r = await page.evaluate(async () => {
      const c = document.querySelector("vicare-heatpump-card"), sr = c.shadowRoot;
      sr.getElementById("phbtn").click();
      await new Promise((f) => setTimeout(f, 300));
      const svg = sr.querySelector("svg.phsvg"), b = svg.getBoundingClientRect();
      const ev = (type, x, y) => svg.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, pointerType: "touch", clientX: x, clientY: y }));
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      ev("pointerdown", x, y); ev("pointerup", x, y + 60);
      const afterSwipe = !!c._phSel;
      ev("pointerdown", x, y); ev("pointerup", x + 2, y + 1);
      return { afterSwipe, afterTap: !!c._phSel?.lock };
    });
    assert.deepEqual(r, { afterSwipe: false, afterTap: true });
    await page.close();
  });
  test("the chip calculations add up as shown", async () => {
    const { page } = await open("cycle=30&lang=en");
    const calcs = await page.evaluate(() => {
      const c = document.querySelector("vicare-heatpump-card"), t = c._t;
      return c._assess(c._cycle(t), c._mode(t), t, {}).filter((r) => r.calc && /=/.test(r.calc)).map((r) => [r.id, r.calc]);
    });
    const num = (s) => parseFloat(s.replace(/[()]/g, "").replace("−", "-"));
    for (const [id, calc] of calcs) {
      if (id === "cop_cycle") {
        // (h2 − h3) / (h2 − h1) = (a − b) / (a − c) = d / e = r
        const m = calc.match(/= \(([\d.]+) − ([\d.]+)\) \/ \(([\d.]+) − ([\d.]+)\) = ([\d.]+) \/ ([\d.]+) = ([\d.]+)/);
        assert.ok(m, calc);
        const [a, b, a2, c2, d, e, r] = m.slice(1).map(Number);
        assert.ok(Math.abs(a - b - d) < 0.051 && Math.abs(a2 - c2 - e) < 0.051 && Math.abs(d / e - r) < 0.0051, calc);
      } else if (id === "expected") {
        const m = calc.match(/([\d.]+) × ([\d.]+) = ([\d.]+)/);
        assert.ok(m && Math.abs(m[1] * m[2] - m[3]) < 0.0051, calc);
      } else if (id === "carnot") {
        const m = calc.match(/^\(([-\d.()−]+) \+ 273\.15\) \/ \(([-\d.()−]+) − ([-\d.()−]+)\) = ([\d.]+)/);
        assert.ok(m, calc);
        const [hi, hi2, lo, r] = m.slice(1).map(num);
        assert.ok(Math.abs((hi + 273.15) / (hi2 - lo) - r) < 0.0051, calc);
      }
    }
    assert.ok(calcs.some(([id]) => id === "cop_cycle") && calcs.some(([id]) => id === "carnot"));
    await page.close();
  });
});

describe("phone view: circuit name without a value", () => {
  test("is not mirrored in the mirrored house", async () => {
    const { page, errors } = await open("lang=fi", { width: 390, height: 900 });
    const r = await page.evaluate(async () => {
      const c = document.querySelector("vicare-heatpump-card");
      c._roles.circ_supply = null; // no supply sensor for the circuit: the name is a bare text
      c._build();
      await new Promise((f) => setTimeout(f, 400));
      const svg = c.shadowRoot.querySelector("#dsvg"), t = svg.querySelector("#floorg text.circlbl.c1");
      return { view: svg.dataset.view, found: !!t, a: t?.getScreenCTM().a };
    });
    assert.equal(r.view, "narrow");
    assert.ok(r.found && r.a > 0, JSON.stringify(r));
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("value pills", { concurrency: 2 }, () => {
  for (const [src, w] of [["ground", 390], ["ground", 700], ["ground", 1000], ["ground", 1800], ["air", 390], ["air", 700], ["air", 1800]])
    test(`numbers centred, no text on a pill (${src}, ${w} px)`, async () => {
      const { page, errors } = await open(`source=${src}&lang=fi&cycle=30`, { width: w, height: 900 });
      const r = await page.evaluate(async () => {
        document.getElementById("host").style.maxWidth = "none";
        await new Promise((f) => setTimeout(f, 600));
        const c = document.querySelector("vicare-heatpump-card"), svg = c.shadowRoot.querySelector("#diagram svg");
        const cv = document.createElement("canvas").getContext("2d");
        const bad = [];
        const vis = (e) => e.getClientRects().length && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden";
        // ink of a text in screen px from the font metrics (descenders included, line spacing not)
        const ink = (t) => {
          const cs = getComputedStyle(t), k = t.getScreenCTM().a, fs = parseFloat(cs.fontSize);
          cv.font = `${cs.fontStyle} ${cs.fontWeight} 100px ${cs.fontFamily}`;
          const m = cv.measureText(t.textContent), q = t.getBoundingClientRect();
          const base = svg.createSVGPoint(); const p0 = t.getStartPositionOfChar(0); base.x = p0.x; base.y = p0.y;
          const y = base.matrixTransform(t.getScreenCTM()).y;
          return { l: q.left, r: q.right, top: y - (m.actualBoundingBoxAscent / 100) * fs * k, bot: y + (m.actualBoundingBoxDescent / 100) * fs * k, digTop: y - (cv.measureText("0123456789").actualBoundingBoxAscent / 100) * fs * k, base: y };
        };
        const texts = [...svg.querySelectorAll("text")].filter((t) => t.textContent.trim() && t.textContent !== "–" && vis(t));
        for (const pill of svg.querySelectorAll("rect.pill")) {
          if (!+pill.getAttribute("width") || !vis(pill)) continue;
          const p = pill.getBoundingClientRect(), num = pill.nextElementSibling, n = ink(num);
          const off = (n.digTop + n.base) / 2 - (p.top + p.bottom) / 2;
          if (Math.abs(off) > 0.6) bad.push(`${num.textContent} off ${off.toFixed(2)}`);
          for (const t of texts) {
            if (t === num) continue;
            const q = ink(t);
            if (q.l < p.right - 1 && q.r > p.left + 1 && q.top < p.bottom + 1 && q.bot > p.top - 1) bad.push(`${t.textContent} on ${num.textContent}`);
          }
        }
        return bad;
      });
      assert.deepEqual(r, []);
      assert.deepEqual(errors, []);
      await page.close();
    });
});

describe("compressor speed in the trend", () => {
  test("drawn with the sensor's unit, normalised", async () => {
    const { page, errors } = await open("source=ground&lang=fi");
    const r = await page.evaluate(() => {
      const c = document.querySelector("vicare-heatpump-card"), sr = c.shadowRoot, eid = c._roles.comp_speed;
      const ttl = () => sr.querySelector("#charts svg.speed .ttl")?.textContent || "";
      const out = [ttl()];
      for (const u of ["revolutionsPerSecond", "Hz", "rpm", "1/min"]) {
        c._hass.states[eid] = { ...c._hass.states[eid], attributes: { ...c._hass.states[eid].attributes, unit_of_measurement: u } };
        c._renderTrend();
        out.push(ttl());
      }
      c._roles.comp_speed = undefined;
      c._renderTrend();
      out.push(String(!!sr.querySelector("#charts svg.speed")));
      return out;
    });
    assert.deepEqual(r, ["% · kompressorin nopeus", "rps · kompressorin nopeus", "Hz · kompressorin nopeus", "rpm · kompressorin nopeus", "rpm · kompressorin nopeus", "false"]);
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("review fixes", { concurrency: 3 }, () => {
  test("history and pressure sensor check also with the trend hidden", async () => {
    const { page, errors } = await open("cycle=30&fault=hp");
    const r = await page.evaluate(async () => {
      const old = document.querySelector("vicare-heatpump-card");
      const c = document.createElement("vicare-heatpump-card");
      c.setConfig({ ...old._config, show_trend: false });
      c.hass = old._hass;
      old.after(c);
      await new Promise((f) => setTimeout(f, 1500));
      return { hist: !!c._hist, hp: !!c._sensorFault().hp };
    });
    assert.deepEqual(r, { hist: true, hp: true });
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("an unavailable blip does not restart the run time", async () => {
    const { page, errors } = await open("cycle=30");
    const r = await page.evaluate(async () => {
      const c = document.querySelector("vicare-heatpump-card"), eid = c._roles.compressor, h0 = c._hass;
      const before = c._runMinutes();
      const set = (state) => { const now = new Date().toISOString(); c.hass = { ...c._hass, states: { ...c._hass.states, [eid]: { ...h0.states[eid], state, last_changed: now, last_updated: now } } }; };
      set("unavailable");
      await new Promise((f) => setTimeout(f, 50));
      const during = c._runMinutes();
      set("on");
      return { before: Math.round(before), during: Math.round(during), after: Math.round(c._runMinutes()) };
    });
    assert.ok(r.before >= 20 && r.during >= r.before && r.after >= r.before, JSON.stringify(r));
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("a ground source unit in cooling is not assessed as heating", async () => {
    const { page, errors } = await open("phase=cooling&cycle=30&lang=en");
    const r = await sr(page, async (root) => {
      root.getElementById("phbtn").click();
      await new Promise((f) => setTimeout(f, 300));
      const a = root.querySelector(".phass");
      return { note: /In cooling the heat exchangers/.test(a?.textContent || ""), bad: a?.querySelectorAll("li.bad, li.warn").length ?? -1 };
    });
    assert.deepEqual(r, { note: true, bad: 0 });
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("pressure warning shown once; axis on local clock hours; labels not repeated", async () => {
    const { page, errors } = await open("cycle=30&fault=hp");
    const r = await sr(page, async (root) => {
      root.getElementById("phbtn").click();
      await new Promise((f) => setTimeout(f, 300));
      const sf = root.getElementById("sfault");
      const shown = [...root.querySelectorAll(".sfaults, .sfault")].filter((e) => e.getClientRects().length).length;
      const axis = [...root.querySelectorAll("#charts svg.axis text")].map((t) => t.textContent);
      const dup = [...root.querySelectorAll("#charts svg:not(.axis):not(.band)")].map((svg) => { const l = [...svg.querySelectorAll("text.ax:not(.ttl)")].map((t) => t.textContent); return new Set(l).size === l.length; });
      return { hiddenOk: !sf || !sf.hidden || getComputedStyle(sf).display === "none", shown, axis, dup };
    });
    assert.ok(r.hiddenOk);
    assert.ok(r.shown <= 1, JSON.stringify(r));
    // every tick a whole local hour divisible by three, or a date at midnight
    for (const l of r.axis) assert.match(l, /^(?:(?:0[0369]|1[258]|2[1])[.:]00|\d{1,2}\.\d{1,2}\.?|\d{1,2}\/\d{1,2})$/, l);
    assert.ok(r.dup.every(Boolean), JSON.stringify(r.dup));
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("refrigerant names are normalised, unknown ones are an error", async () => {
    const { page, errors } = await open("");
    const r = await page.evaluate(() => {
      const c = document.querySelector("vicare-heatpump-card"), base = { ...c._config };
      const out = [];
      for (const n of ["r-32", "R 410a", "r134A", "R454b"]) { c.setConfig({ ...base, refrigerant: n }); out.push(c._config.refrigerant); }
      try { c.setConfig({ ...base, refrigerant: "R999" }); out.push("no error"); } catch (e) { out.push("error"); }
      c.setConfig(base);
      return out;
    });
    assert.deepEqual(r, ["R32", "R410A", "R134a", "R454B", "error"]);
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("settling time", () => {
  test("defaults to 5 min for a ground source and 7 min for an air source; a set value wins", async () => {
    const out = {};
    for (const src of ["ground", "air"]) {
      const { page, errors } = await open(`source=${src}`);
      out[src] = await page.evaluate(() => {
        const c = document.querySelector("vicare-heatpump-card");
        const d = c._steadyMin();
        c.setConfig({ ...c._config, steady_minutes: 12 });
        const set = c._steadyMin();
        c.setConfig({ ...c._config, steady_minutes: 0 });
        return [d, set, c._steadyMin()];
      });
      assert.deepEqual(errors, []);
      await page.close();
    }
    assert.deepEqual(out, { ground: [5, 12, 0], air: [7, 12, 0] });
  });
});

describe("explanations and tooltips", { concurrency: 2 }, () => {
  for (const [w, big] of [[1280, false], [1600, true], [390, false]])
    test(`a check row opens its explanation in place (${w} px${big ? ", enlarged" : ""})`, async () => {
      const { page, errors } = await open("cycle=30&lang=fi", { width: w, height: 900 });
      await page.evaluate(async (big) => {
        document.getElementById("host").style.maxWidth = "none";
        const sr = document.querySelector("vicare-heatpump-card").shadowRoot;
        sr.getElementById("phbtn").click();
        await new Promise((f) => setTimeout(f, 300));
        if (big) { sr.querySelector('[data-ph="big"]').click(); await new Promise((f) => setTimeout(f, 500)); }
        sr.querySelector('[data-ic="superheat"]').scrollIntoView({ block: "center" });
      }, big);
      const at = (id) => page.evaluate((id) => { const r = document.querySelector("vicare-heatpump-card").shadowRoot.querySelector(`[data-ic="${id}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
      for (const id of ["superheat", "water_dt", "cop_cycle"]) {
        const a = await at(id);
        await page.mouse.click(a[0], a[1]);
        await page.waitForTimeout(200);
        const txt = await page.evaluate(() => document.querySelector("vicare-heatpump-card").shadowRoot.querySelector(".icx")?.textContent || "");
        const b = await at(id);
        assert.ok(Math.abs(b[1] - a[1]) < 1, `${id} moved ${b[1] - a[1]} px`);
        assert.ok(txt.length > 20, `${id}: ${txt}`);
        await page.mouse.click(b[0], b[1]);
        await page.waitForTimeout(200);
        assert.ok(Math.abs((await at(id))[1] - b[1]) < 1, `${id} moved on closing`);
      }
      assert.deepEqual(errors, []);
      await page.close();
    });
  test("hover shows the card's own tooltip, no browser title tooltips", async () => {
    const { page } = await open("cycle=30&lang=fi");
    const c = await page.evaluate(async () => {
      const sr = document.querySelector("vicare-heatpump-card").shadowRoot;
      sr.getElementById("phbtn").click();
      await new Promise((f) => setTimeout(f, 300));
      const r = sr.querySelector('[data-fam="isd"]').getBoundingClientRect();
      return { x: r.x + 10, y: r.y + 8, titles: sr.querySelectorAll("[title]").length };
    });
    assert.equal(c.titles, 0);
    await page.mouse.move(c.x - 40, c.y + 40);
    await page.mouse.move(c.x, c.y, { steps: 4 });
    await page.waitForTimeout(600);
    const tip = await page.evaluate(() => document.querySelector("vicare-heatpump-card").shadowRoot.querySelector(".vhptip.show")?.textContent || "");
    assert.match(tip, /^Tiheys/);
    await page.close();
  });
  test("the tooltip stays steady while the card redraws under the mouse", async () => {
    const { page, errors } = await open("cycle=30&lang=fi");
    const c = await page.evaluate(async () => {
      const sr = document.querySelector("vicare-heatpump-card").shadowRoot;
      sr.getElementById("phbtn").click();
      await new Promise((f) => setTimeout(f, 300));
      const el = sr.querySelector('li.cl[data-ic="evap_approach"]') || sr.querySelector("li.cl[data-ic]");
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      return { x: r.x + 40, y: r.y + r.height / 2 };
    });
    await page.mouse.move(c.x, c.y - 60);
    await page.mouse.move(c.x, c.y, { steps: 4 });
    await page.waitForTimeout(500);
    // redraw as a Home Assistant update does, with a small mouse move after each, and sample the tip in between
    const seen = [];
    for (let k = 0; k < 6; k++) {
      await page.evaluate(() => document.querySelector("vicare-heatpump-card")._renderPH());
      await page.mouse.move(c.x + (k % 2), c.y);
      for (let j = 0; j < 4; j++) {
        seen.push(await page.evaluate(() => !!document.querySelector("vicare-heatpump-card").shadowRoot.querySelector(".vhptip.show")));
        await page.waitForTimeout(40);
      }
    }
    assert.ok(seen.every(Boolean), "tooltip hidden during redraws: " + seen.map(Number).join(""));
    // leaving the redrawn row still hides it
    await page.mouse.move(c.x, c.y + 400, { steps: 4 });
    await page.waitForTimeout(100);
    const after = await page.evaluate(() => !!document.querySelector("vicare-heatpump-card").shadowRoot.querySelector(".vhptip.show"));
    assert.equal(after, false);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
