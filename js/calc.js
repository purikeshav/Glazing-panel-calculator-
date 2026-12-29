/**
 * Glazing panel takeoff calculations.
 * Area is computed in the entered unit. Display and CSV convert through millimetres.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.GlazingCalc = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MM_PER_INCH = 25.4;
  const SQ_M_PER_SQ_FT = 0.09290304;
  const KG_PER_LB = 0.45359237;

  const DEFAULT_WEIGHT_LB_PER_SQ_FT = 6.5;
  const DEFAULT_BITE = 0;

  function isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function parseNumber(value) {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : NaN;
    }
    if (typeof value !== "string") {
      return NaN;
    }
    const trimmed = value.trim();
    if (trimmed === "") {
      return NaN;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  function toMm(value, unit) {
    const n = parseNumber(value);
    if (!Number.isFinite(n)) {
      return NaN;
    }
    if (unit === "mm") {
      return n;
    }
    if (unit === "in") {
      return roundTo(n * MM_PER_INCH, 4);
    }
    throw new Error("Unit must be 'in' or 'mm'.");
  }

  function fromMm(mm, unit) {
    if (!Number.isFinite(mm)) {
      return NaN;
    }
    if (unit === "mm") {
      return mm;
    }
    if (unit === "in") {
      return mm / MM_PER_INCH;
    }
    throw new Error("Unit must be 'in' or 'mm'.");
  }

  function convertLength(value, fromUnit, toUnit) {
    if (fromUnit === toUnit) {
      return parseNumber(value);
    }
    return fromMm(toMm(value, fromUnit), toUnit);
  }

  function roundTo(value, digits) {
    if (!Number.isFinite(value)) {
      return NaN;
    }
    const factor = 10 ** digits;
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function formatLength(mm, unit) {
    const value = fromMm(mm, unit);
    if (!Number.isFinite(value)) {
      return "";
    }
    return unit === "mm" ? roundTo(value, 1).toFixed(1) : roundTo(value, 3).toFixed(3);
  }

  function formatInputLength(mm, unit) {
    const value = fromMm(mm, unit);
    if (!Number.isFinite(value)) {
      return "";
    }
    const rounded = unit === "mm" ? roundTo(value, 1) : roundTo(value, 3);
    return String(rounded);
  }

  function formatArea(value, digits) {
    if (!Number.isFinite(value)) {
      return "";
    }
    return roundTo(value, digits).toFixed(digits);
  }

  function glassCutMm(openingMm, biteMm) {
    return openingMm - 2 * biteMm;
  }

  function areaSqMFromMm(widthMm, heightMm) {
    return (widthMm / 1000) * (heightMm / 1000);
  }

  function perimeterMm(widthMm, heightMm) {
    return 2 * (widthMm + heightMm);
  }

  function emptyTotals() {
    return {
      count: 0,
      areaSqFt: 0,
      areaSqM: 0,
      perimeterMm: 0,
      weightLb: 0,
      weightKg: 0,
    };
  }

  function addToTotals(totals, row) {
    totals.count += row.quantity;
    totals.areaSqFt += row.areaTotalSqFt;
    totals.areaSqM += row.areaTotalSqM;
    totals.perimeterMm += row.perimeterTotalMm;
    totals.weightLb += row.weightTotalLb;
    totals.weightKg += row.weightTotalKg;
    return totals;
  }

  function normalizeSettings(settings) {
    const unit = settings && settings.unit === "mm" ? "mm" : "in";
    const bite = parseNumber(settings && settings.bite);
    const weight = parseNumber(settings && settings.weightLbPerSqFt);
    return {
      unit,
      bite: Number.isFinite(bite) ? bite : DEFAULT_BITE,
      biteMm: Number.isFinite(bite) ? toMm(bite, unit) : 0,
      weightLbPerSqFt: Number.isFinite(weight) ? weight : DEFAULT_WEIGHT_LB_PER_SQ_FT,
    };
  }

  function validateSettings(settings) {
    const errors = [];
    const normalized = normalizeSettings(settings);
    if (normalized.bite < 0) {
      errors.push("Glass bite / deduction cannot be negative.");
    }
    if (normalized.weightLbPerSqFt < 0) {
      errors.push("Glass weight per sq ft cannot be negative.");
    }
    return { settings: normalized, errors };
  }

  function computePanel(panel, settings) {
    const normalized = normalizeSettings(settings);
    const mark = String((panel && panel.mark) || "").trim();
    const glassType = String((panel && panel.glassType) || "").trim() || "Unspecified";
    const width = parseNumber(panel && panel.width);
    const height = parseNumber(panel && panel.height);
    const quantityRaw = parseNumber(panel && panel.quantity);
    const quantity = Number.isFinite(quantityRaw) ? quantityRaw : NaN;
    const errors = [];

    const blank = !mark && !Number.isFinite(width) && !Number.isFinite(height);

    if (blank) {
      return {
        blank: true,
        valid: false,
        errors: [],
        mark,
        glassType,
        quantity: 0,
      };
    }

    if (!Number.isFinite(width) || width <= 0) {
      errors.push("Width must be greater than zero.");
    }
    if (!Number.isFinite(height) || height <= 0) {
      errors.push("Height must be greater than zero.");
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isInteger(quantity)) {
      errors.push("Quantity must be a whole number greater than zero.");
    }
    if (normalized.bite < 0) {
      errors.push("Glass bite / deduction cannot be negative.");
    }

    const widthMm = Number.isFinite(width) ? toMm(width, normalized.unit) : NaN;
    const heightMm = Number.isFinite(height) ? toMm(height, normalized.unit) : NaN;
    const glassWidth = Number.isFinite(width) ? glassCutMm(width, normalized.bite) : NaN;
    const glassHeight = Number.isFinite(height) ? glassCutMm(height, normalized.bite) : NaN;
    const glassWidthMm = Number.isFinite(glassWidth) ? toMm(glassWidth, normalized.unit) : NaN;
    const glassHeightMm = Number.isFinite(glassHeight) ? toMm(glassHeight, normalized.unit) : NaN;

    if (Number.isFinite(glassWidth) && glassWidth <= 0) {
      errors.push("Glass width is zero or negative after bite deduction.");
    }
    if (Number.isFinite(glassHeight) && glassHeight <= 0) {
      errors.push("Glass height is zero or negative after bite deduction.");
    }

    if (errors.length) {
      return {
        blank: false,
        valid: false,
        errors,
        mark,
        glassType,
        quantity: Number.isFinite(quantity) ? quantity : 0,
        openingWidthMm: widthMm,
        openingHeightMm: heightMm,
        glassWidthMm,
        glassHeightMm,
      };
    }

    const areaEachSqM = areaSqMFromMm(glassWidthMm, glassHeightMm);
    const areaEachSqFt = areaSqMFromMm(glassWidthMm, glassHeightMm) / SQ_M_PER_SQ_FT;
    const perimeterEachMm = perimeterMm(glassWidthMm, glassHeightMm);
    const weightEachLb = areaEachSqFt * normalized.weightLbPerSqFt;
    const weightEachKg = weightEachLb * KG_PER_LB;

    return {
      blank: false,
      valid: true,
      errors: [],
      mark,
      glassType,
      quantity,
      openingWidthMm: widthMm,
      openingHeightMm: heightMm,
      glassWidthMm,
      glassHeightMm,
      areaEachSqFt,
      areaEachSqM,
      areaTotalSqFt: areaEachSqFt * quantity,
      areaTotalSqM: areaEachSqM * quantity,
      perimeterEachMm,
      perimeterTotalMm: perimeterEachMm * quantity,
      weightEachLb,
      weightEachKg,
      weightTotalLb: weightEachLb * quantity,
      weightTotalKg: weightEachKg * quantity,
    };
  }

  function computeTakeoff(panels, settings) {
    const { settings: normalized, errors: settingErrors } = validateSettings(settings);
    const rows = (panels || []).map(function (panel, index) {
      const result = computePanel(panel, normalized);
      result.index = index;
      result.id = panel && panel.id ? panel.id : String(index);
      return result;
    });

    const validRows = rows.filter(function (row) {
      return row.valid;
    });
    const totals = validRows.reduce(addToTotals, emptyTotals());
    const byTypeMap = new Map();

    validRows.forEach(function (row) {
      const key = row.glassType;
      if (!byTypeMap.has(key)) {
        byTypeMap.set(key, Object.assign({ glassType: key }, emptyTotals()));
      }
      addToTotals(byTypeMap.get(key), row);
    });

    const byType = Array.from(byTypeMap.values()).sort(function (a, b) {
      return a.glassType.localeCompare(b.glassType);
    });

    return {
      settings: normalized,
      settingErrors,
      rows,
      validRows,
      totals,
      byType,
    };
  }

  function csvEscape(value) {
    const text = value == null ? "" : String(value);
    if (/[",\n\r]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function csvRow(values) {
    return values.map(csvEscape).join(",");
  }

  function takeoffToCsv(takeoff) {
    const unit = takeoff.settings.unit;
    const unitLabel = unit === "mm" ? "mm" : "in";
    const lines = [];

    lines.push(
      csvRow([
        "Mark",
        "Glass type",
        "Quantity",
        "Opening width (" + unitLabel + ")",
        "Opening height (" + unitLabel + ")",
        "Bite per side (" + unitLabel + ")",
        "Glass width (" + unitLabel + ")",
        "Glass height (" + unitLabel + ")",
        "Area each (sq ft)",
        "Area each (m2)",
        "Area total (sq ft)",
        "Area total (m2)",
        "Perimeter each (" + unitLabel + ")",
        "Perimeter total (" + unitLabel + ")",
        "Weight each (lb)",
        "Weight total (lb)",
        "Weight total (kg)",
      ])
    );

    takeoff.validRows.forEach(function (row) {
      lines.push(
        csvRow([
          row.mark,
          row.glassType,
          row.quantity,
          formatLength(row.openingWidthMm, unit),
          formatLength(row.openingHeightMm, unit),
          formatLength(takeoff.settings.biteMm, unit),
          formatLength(row.glassWidthMm, unit),
          formatLength(row.glassHeightMm, unit),
          formatArea(row.areaEachSqFt, 3),
          formatArea(row.areaEachSqM, 3),
          formatArea(row.areaTotalSqFt, 3),
          formatArea(row.areaTotalSqM, 3),
          formatLength(row.perimeterEachMm, unit),
          formatLength(row.perimeterTotalMm, unit),
          formatArea(row.weightEachLb, 2),
          formatArea(row.weightTotalLb, 2),
          formatArea(row.weightTotalKg, 2),
        ])
      );
    });

    lines.push("");
    lines.push(csvRow(["Summary by glass type"]));
    lines.push(
      csvRow([
        "Glass type",
        "Count",
        "Area (sq ft)",
        "Area (m2)",
        "Perimeter (" + unitLabel + ")",
        "Weight (lb)",
        "Weight (kg)",
      ])
    );

    takeoff.byType.forEach(function (group) {
      lines.push(
        csvRow([
          group.glassType,
          group.count,
          formatArea(group.areaSqFt, 3),
          formatArea(group.areaSqM, 3),
          formatLength(group.perimeterMm, unit),
          formatArea(group.weightLb, 2),
          formatArea(group.weightKg, 2),
        ])
      );
    });

    lines.push("");
    lines.push(
      csvRow([
        "TOTAL",
        takeoff.totals.count,
        formatArea(takeoff.totals.areaSqFt, 3),
        formatArea(takeoff.totals.areaSqM, 3),
        formatLength(takeoff.totals.perimeterMm, unit),
        formatArea(takeoff.totals.weightLb, 2),
        formatArea(takeoff.totals.weightKg, 2),
      ])
    );

    return lines.join("\n") + "\n";
  }

  return {
    MM_PER_INCH,
    SQ_M_PER_SQ_FT,
    KG_PER_LB,
    DEFAULT_WEIGHT_LB_PER_SQ_FT,
    DEFAULT_BITE,
    parseNumber,
    toMm,
    fromMm,
    convertLength,
    roundTo,
    formatLength,
    formatInputLength,
    formatArea,
    glassCutMm,
    areaSqMFromMm,
    perimeterMm,
    normalizeSettings,
    validateSettings,
    computePanel,
    computeTakeoff,
    csvEscape,
    takeoffToCsv,
    isFiniteNumber,
  };
});
