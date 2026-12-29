const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const Calc = require("../js/calc.js");

describe("unit conversion", function () {
  it("converts inches to millimetres and back", function () {
    assert.equal(Calc.toMm(1, "in"), 25.4);
    assert.equal(Calc.fromMm(25.4, "in"), 1);
    assert.equal(Calc.roundTo(Calc.convertLength(48, "in", "mm"), 6), 1219.2);
    assert.equal(Calc.roundTo(Calc.convertLength(1219.2, "mm", "in"), 6), 48);
  });

  it("leaves millimetre values unchanged", function () {
    assert.equal(Calc.toMm(1200, "mm"), 1200);
    assert.equal(Calc.fromMm(1200, "mm"), 1200);
  });
});

describe("glass cut size", function () {
  it("deducts bite from each side of the opening", function () {
    const row = Calc.computePanel(
      { mark: "WW-01", width: 48, height: 96, quantity: 1, glassType: "IGU" },
      { unit: "in", bite: 0.5, weightLbPerSqFt: 6.5 }
    );
    assert.equal(row.valid, true);
    assert.equal(Calc.roundTo(Calc.fromMm(row.glassWidthMm, "in"), 6), 47);
    assert.equal(Calc.roundTo(Calc.fromMm(row.glassHeightMm, "in"), 6), 95);
  });

  it("uses the opening size when bite is zero", function () {
    const row = Calc.computePanel(
      { mark: "WW-01", width: 1200, height: 2400, quantity: 2, glassType: "IGU" },
      { unit: "mm", bite: 0, weightLbPerSqFt: 6.5 }
    );
    assert.equal(row.glassWidthMm, 1200);
    assert.equal(row.glassHeightMm, 2400);
  });

  it("rejects a bite that consumes the opening", function () {
    const row = Calc.computePanel(
      { mark: "WW-01", width: 10, height: 10, quantity: 1, glassType: "IGU" },
      { unit: "in", bite: 5, weightLbPerSqFt: 6.5 }
    );
    assert.equal(row.valid, false);
    assert.match(row.errors.join(" "), /bite deduction/i);
  });
});

describe("area, perimeter, and weight", function () {
  it("computes a 48 x 96 in lite in square feet and square metres", function () {
    const row = Calc.computePanel(
      { mark: "WW-01", width: 48, height: 96, quantity: 1, glassType: "IGU" },
      { unit: "in", bite: 0, weightLbPerSqFt: 6.5 }
    );
    assert.equal(row.areaEachSqFt, 32);
    assert.equal(Calc.roundTo(row.areaEachSqM, 6), Calc.roundTo(32 * Calc.SQ_M_PER_SQ_FT, 6));
    assert.equal(Calc.roundTo(Calc.fromMm(row.perimeterEachMm, "in"), 6), 288);
    assert.equal(row.weightEachLb, 208);
  });

  it("multiplies area, perimeter, and weight by quantity", function () {
    const row = Calc.computePanel(
      { mark: "WW-01", width: 48, height: 96, quantity: 4, glassType: "IGU" },
      { unit: "in", bite: 0, weightLbPerSqFt: 6.5 }
    );
    assert.equal(row.areaTotalSqFt, 128);
    assert.equal(Calc.roundTo(Calc.fromMm(row.perimeterTotalMm, "in"), 6), 1152);
    assert.equal(row.weightTotalLb, 832);
    assert.equal(Calc.roundTo(row.weightTotalKg, 4), Calc.roundTo(832 * Calc.KG_PER_LB, 4));
  });

  it("keeps the same area after converting a lite from inches to millimetres", function () {
    const inches = Calc.computePanel(
      { mark: "WW-01", width: 48, height: 96, quantity: 1, glassType: "IGU" },
      { unit: "in", bite: 0, weightLbPerSqFt: 6.5 }
    );
    const millimetres = Calc.computePanel(
      { mark: "WW-01", width: 1219.2, height: 2438.4, quantity: 1, glassType: "IGU" },
      { unit: "mm", bite: 0, weightLbPerSqFt: 6.5 }
    );
    assert.equal(Calc.roundTo(inches.areaEachSqFt, 6), 32);
    assert.equal(Calc.roundTo(millimetres.areaEachSqFt, 6), 32);
    assert.equal(Calc.roundTo(inches.areaEachSqM, 6), Calc.roundTo(millimetres.areaEachSqM, 6));
  });

  it("uses glass cut size, not opening size, for area", function () {
    const row = Calc.computePanel(
      { mark: "WW-01", width: 48, height: 96, quantity: 1, glassType: "IGU" },
      { unit: "in", bite: 0.5, weightLbPerSqFt: 1 }
    );
    const expectedSqFt = (47 * 95) / 144;
    assert.equal(Calc.roundTo(row.areaEachSqFt, 6), Calc.roundTo(expectedSqFt, 6));
  });
});

describe("takeoff totals and grouping", function () {
  const panels = [
    { mark: "WW-01", width: 48, height: 96, quantity: 2, glassType: "IGU" },
    { mark: "WW-02", width: 48, height: 24, quantity: 2, glassType: "Spandrel" },
    { mark: "WW-03", width: 36, height: 84, quantity: 1, glassType: "IGU" },
    { mark: "", width: "", height: "", quantity: 1, glassType: "IGU" },
  ];

  it("ignores blank rows and totals valid lites", function () {
    const takeoff = Calc.computeTakeoff(panels, {
      unit: "in",
      bite: 0,
      weightLbPerSqFt: 6.5,
    });
    assert.equal(takeoff.validRows.length, 3);
    assert.equal(takeoff.totals.count, 5);
    const expectedSqFt = 32 * 2 + 8 * 2 + (36 * 84) / 144;
    assert.equal(Calc.roundTo(takeoff.totals.areaSqFt, 6), Calc.roundTo(expectedSqFt, 6));
  });

  it("groups purchasing totals by glass type", function () {
    const takeoff = Calc.computeTakeoff(panels, {
      unit: "in",
      bite: 0,
      weightLbPerSqFt: 6.5,
    });
    assert.equal(takeoff.byType.length, 2);
    const blank = Calc.computePanel(
      { mark: "", width: "", height: "", quantity: 1, glassType: "IGU" },
      { unit: "in", bite: 0, weightLbPerSqFt: 6.5 }
    );
    assert.equal(blank.blank, true);
    const igu = takeoff.byType.find(function (group) {
      return group.glassType === "IGU";
    });
    const spandrel = takeoff.byType.find(function (group) {
      return group.glassType === "Spandrel";
    });
    assert.equal(igu.count, 3);
    assert.equal(spandrel.count, 2);
    assert.equal(spandrel.areaSqFt, 16);
  });

  it("rejects invalid quantity and negative bite", function () {
    const badQty = Calc.computePanel(
      { mark: "WW-01", width: 48, height: 96, quantity: 1.5, glassType: "IGU" },
      { unit: "in", bite: 0, weightLbPerSqFt: 6.5 }
    );
    assert.equal(badQty.valid, false);

    const settings = Calc.validateSettings({ unit: "in", bite: -0.25, weightLbPerSqFt: 6.5 });
    assert.equal(settings.errors.length, 1);
  });
});

describe("CSV export", function () {
  it("escapes commas and quotes", function () {
    assert.equal(Calc.csvEscape('Tower A, East'), '"Tower A, East"');
    assert.equal(Calc.csvEscape('Mark "A"'), '"Mark ""A"""');
  });

  it("includes panel rows, type summary, and totals", function () {
    const takeoff = Calc.computeTakeoff(
      [
        { mark: "WW-01", width: 48, height: 96, quantity: 2, glassType: "IGU" },
        { mark: "SP-01", width: 48, height: 24, quantity: 2, glassType: "Spandrel" },
      ],
      { unit: "in", bite: 0, weightLbPerSqFt: 6.5 }
    );
    const csv = Calc.takeoffToCsv(takeoff);
    assert.match(csv, /Mark,Glass type,Quantity/);
    assert.match(csv, /WW-01,IGU,2/);
    assert.match(csv, /Summary by glass type/);
    assert.match(csv, /Spandrel,2/);
    assert.match(csv, /TOTAL,4/);
  });
});
