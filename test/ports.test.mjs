// Port names: a Valeton GP-50 must not be taken for a GP-5. The same cases as OpenGP5's docs/flasher/test/flasher.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fastTiming } from "../src/lib/sim.js";
import * as F from "../src/lib/gp5flash.js";

fastTiming();

// A GP-50's port names start with "GP-5" too ("GP-50 0" / "GP-50 1" on Windows), so a name match
// must not take one for a GP-5 or send it a query. The same names as tools/test_gp5tool.py.
const GP5 = ["GP-5:GP-5 MIDI 1 16:0", "GP-5 Open FW 2", "GP-5 Open FW:GP-5 Open FW MIDI 1 16:0", "GP-5 Open FW",
  "GP-5 1", "GP-5 2", "GP-5 Open FW 1", "GP-5 MIDI 1", "GP-5 Open FW MIDI 1", "2- GP-5", "2- GP-5 Open FW"];
const GP50 = ["GP-50 MIDI", "GP-50:GP-50 MIDI 1 20:0", "GP-50 0", "GP-50 1", "GP-50 Open FW", "GP-50 Open FW 2",
  "GP-50 MIDI 1"];
function listed(names) {           // ports that list `names` and open into a pedal that never answers
  const opened = [];
  return { opened, names: async () => names, open: async (n) => {
    opened.push(n);
    return { flush() {}, async send() {}, async recv() { return null; }, async close() {} };
  } };
}

test("ports: only a GP-5 device name is taken for a GP-5", async () => {
  for (const n of GP5) {
    assert.equal(F.isGp5Port(n), true, n);
    assert.equal(F.isGp5Port(n, true), n.includes("Open FW"), n);
    assert.deepEqual(await F.find(listed([n])), [n, n.includes("Open FW") ? F.MODE_OPEN : F.MODE_SILENT], n);
  }
  for (const n of GP50) {
    assert.equal(F.isGp5Port(n), false, n);
    assert.equal(F.isGp5Port(n, true), false, n);
  }
  const ports = { names: async () => GP50, open: async (n) => assert.fail(`opened ${n}`) };
  assert.deepEqual(await F.find(ports), [null, null]);          // a GP-50 is never sent the 12 30 query
});

test("ports: a GP-50 listed first is passed over", async () => {
  for (const [names, want] of [[["GP-50 1", "GP-5 2"], ["GP-5 2", F.MODE_SILENT]],
    [["GP-50:GP-50 MIDI 1 20:0", "GP-5:GP-5 MIDI 1 16:0"], ["GP-5:GP-5 MIDI 1 16:0", F.MODE_SILENT]],
    [["GP-50 Open FW", "GP-5 Open FW 2"], ["GP-5 Open FW 2", F.MODE_OPEN]],
    // made up: only a plain substring test takes it, so a call site that goes back to one fails
    [["GP-5 Open FW0", "GP-5 Open FW 2"], ["GP-5 Open FW 2", F.MODE_OPEN]]]) {
    const ports = listed(names);
    assert.deepEqual(await F.find(ports), want);
    assert.ok(!ports.opened.includes(names[0]), names[0]);
  }
});
