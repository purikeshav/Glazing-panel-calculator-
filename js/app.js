(function () {
  "use strict";

  const Calc = window.GlazingCalc;
  const STORAGE_KEY = "glazing-panel-calculator:v1";
  const SAVED_KEY = "glazing-panel-calculator:saved:v1";

  const els = {
    jobName: document.getElementById("job-name"),
    bite: document.getElementById("bite"),
    weight: document.getElementById("weight"),
    unitInputs: Array.from(document.querySelectorAll('input[name="unit"]')),
    unitLabels: Array.from(document.querySelectorAll("[data-unit-label]")),
    panelBody: document.getElementById("panel-body"),
    rowTemplate: document.getElementById("row-template"),
    addRow: document.getElementById("add-row"),
    loadSample: document.getElementById("load-sample"),
    exportCsv: document.getElementById("export-csv"),
    saveLocal: document.getElementById("save-local"),
    loadLocal: document.getElementById("load-local"),
    clearAll: document.getElementById("clear-all"),
    status: document.getElementById("status"),
    settingsError: document.getElementById("settings-error"),
    rowError: document.getElementById("row-error"),
    totalCount: document.getElementById("total-count"),
    totalArea: document.getElementById("total-area"),
    totalPerimeter: document.getElementById("total-perimeter"),
    totalWeight: document.getElementById("total-weight"),
    summaryBody: document.getElementById("summary-body"),
  };

  let state = defaultState();
  let saveTimer = 0;

  function defaultState() {
    return {
      version: 1,
      jobName: "",
      unit: "in",
      bite: 0,
      weightLbPerSqFt: Calc.DEFAULT_WEIGHT_LB_PER_SQ_FT,
      panels: [blankPanel()],
    };
  }

  function blankPanel() {
    return {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
      mark: "",
      width: "",
      height: "",
      quantity: 1,
      glassType: "IGU",
    };
  }

  function currentUnit() {
    const checked = els.unitInputs.find(function (input) {
      return input.checked;
    });
    return checked ? checked.value : "in";
  }

  function setStatus(message) {
    els.status.textContent = message || "";
  }

  function readSettingsFromForm() {
    return {
      unit: currentUnit(),
      bite: els.bite.value,
      weightLbPerSqFt: els.weight.value,
    };
  }

  function readPanelsFromDom() {
    return Array.from(els.panelBody.querySelectorAll("tr")).map(function (row) {
      return {
        id: row.dataset.id,
        mark: row.querySelector(".mark").value,
        width: row.querySelector(".width").value,
        height: row.querySelector(".height").value,
        quantity: row.querySelector(".qty").value,
        glassType: row.querySelector(".glass-type").value,
      };
    });
  }

  function collectState() {
    const settings = readSettingsFromForm();
    return {
      version: 1,
      jobName: els.jobName.value.trim(),
      unit: settings.unit,
      bite: settings.bite,
      weightLbPerSqFt: settings.weightLbPerSqFt,
      panels: readPanelsFromDom(),
    };
  }

  function persist(showMessage) {
    state = collectState();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (showMessage) {
        localStorage.setItem(SAVED_KEY, JSON.stringify(state));
        setStatus("Saved in this browser.");
      }
    } catch (err) {
      setStatus("Could not save in this browser.");
    }
  }

  function scheduleAutosave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function () {
      persist(false);
    }, 200);
  }

  function readStorage(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.panels)) {
        return null;
      }
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function loadStored() {
    return readStorage(STORAGE_KEY);
  }

  function loadSaved() {
    return readStorage(SAVED_KEY);
  }

  function applyState(next) {
    state = Object.assign(defaultState(), next || {});
    if (!state.panels.length) {
      state.panels = [blankPanel()];
    }
    els.jobName.value = state.jobName || "";
    els.bite.value = state.bite === "" || state.bite == null ? 0 : state.bite;
    els.weight.value =
      state.weightLbPerSqFt === "" || state.weightLbPerSqFt == null
        ? Calc.DEFAULT_WEIGHT_LB_PER_SQ_FT
        : state.weightLbPerSqFt;
    els.unitInputs.forEach(function (input) {
      input.checked = input.value === (state.unit === "mm" ? "mm" : "in");
    });
    updateUnitLabels();
    renderRows(state.panels);
    refresh();
  }

  function updateUnitLabels() {
    const unit = currentUnit();
    els.unitLabels.forEach(function (label) {
      label.textContent = unit;
    });
  }

  function renderRows(panels) {
    els.panelBody.replaceChildren();
    panels.forEach(function (panel) {
      els.panelBody.appendChild(createRow(panel));
    });
  }

  function createRow(panel) {
    const node = els.rowTemplate.content.firstElementChild.cloneNode(true);
    node.dataset.id = panel.id || blankPanel().id;
    node.querySelector(".mark").value = panel.mark || "";
    node.querySelector(".width").value = panel.width === 0 || panel.width ? panel.width : "";
    node.querySelector(".height").value = panel.height === 0 || panel.height ? panel.height : "";
    node.querySelector(".qty").value = panel.quantity === 0 || panel.quantity ? panel.quantity : 1;
    node.querySelector(".glass-type").value = panel.glassType || "";
    return node;
  }

  function formatPair(primary, secondary) {
    return primary + " · " + secondary;
  }

  function refresh() {
    const settings = readSettingsFromForm();
    const panels = readPanelsFromDom();
    const takeoff = Calc.computeTakeoff(panels, settings);
    const unit = takeoff.settings.unit;

    if (takeoff.settingErrors.length) {
      els.settingsError.hidden = false;
      els.settingsError.textContent = takeoff.settingErrors.join(" ");
    } else {
      els.settingsError.hidden = true;
      els.settingsError.textContent = "";
    }

    const rowErrors = [];
    Array.from(els.panelBody.querySelectorAll("tr")).forEach(function (rowEl, index) {
      const result = takeoff.rows[index];
      rowEl.classList.toggle("invalid", Boolean(result && !result.blank && !result.valid));
      const glassSize = rowEl.querySelector(".glass-size");
      const areaEach = rowEl.querySelector(".area-each");
      const areaTotal = rowEl.querySelector(".area-total");
      const perimeter = rowEl.querySelector(".perimeter");
      const weight = rowEl.querySelector(".weight");

      if (!result || result.blank) {
        glassSize.textContent = "—";
        areaEach.textContent = "—";
        areaTotal.textContent = "—";
        perimeter.textContent = "—";
        weight.textContent = "—";
        return;
      }

      if (!result.valid) {
        glassSize.textContent = "Check inputs";
        areaEach.textContent = "—";
        areaTotal.textContent = "—";
        perimeter.textContent = "—";
        weight.textContent = "—";
        rowErrors.push((result.mark || "Row " + (index + 1)) + ": " + result.errors[0]);
        return;
      }

      glassSize.textContent =
        Calc.formatLength(result.glassWidthMm, unit) +
        " × " +
        Calc.formatLength(result.glassHeightMm, unit);
      areaEach.textContent =
        Calc.formatArea(result.areaEachSqFt, 3) + " / " + Calc.formatArea(result.areaEachSqM, 3);
      areaTotal.textContent =
        Calc.formatArea(result.areaTotalSqFt, 3) + " / " + Calc.formatArea(result.areaTotalSqM, 3);
      perimeter.textContent =
        Calc.formatLength(result.perimeterEachMm, unit) +
        " / " +
        Calc.formatLength(result.perimeterTotalMm, unit);
      weight.textContent =
        Calc.formatArea(result.weightEachLb, 2) + " / " + Calc.formatArea(result.weightTotalLb, 2);
    });

    if (rowErrors.length) {
      els.rowError.hidden = false;
      els.rowError.textContent = rowErrors.join(" ");
    } else {
      els.rowError.hidden = true;
      els.rowError.textContent = "";
    }

    els.totalCount.textContent = String(takeoff.totals.count);
    els.totalArea.textContent = formatPair(
      Calc.formatArea(takeoff.totals.areaSqFt, 3) + " ft²",
      Calc.formatArea(takeoff.totals.areaSqM, 3) + " m²"
    );
    els.totalPerimeter.textContent =
      Calc.formatLength(takeoff.totals.perimeterMm, unit) + " " + unit;
    els.totalWeight.textContent = formatPair(
      Calc.formatArea(takeoff.totals.weightLb, 2) + " lb",
      Calc.formatArea(takeoff.totals.weightKg, 2) + " kg"
    );

    renderSummary(takeoff);
    scheduleAutosave();
    return takeoff;
  }

  function renderSummary(takeoff) {
    els.summaryBody.replaceChildren();
    if (!takeoff.byType.length) {
      const empty = document.createElement("tr");
      empty.className = "empty-row";
      const cell = document.createElement("td");
      cell.colSpan = 7;
      cell.textContent = "Add panels to see a purchasing summary.";
      empty.appendChild(cell);
      els.summaryBody.appendChild(empty);
      return;
    }

    takeoff.byType.forEach(function (group) {
      const tr = document.createElement("tr");
      [
        group.glassType,
        String(group.count),
        Calc.formatArea(group.areaSqFt, 3),
        Calc.formatArea(group.areaSqM, 3),
        Calc.formatLength(group.perimeterMm, takeoff.settings.unit) + " " + takeoff.settings.unit,
        Calc.formatArea(group.weightLb, 2),
        Calc.formatArea(group.weightKg, 2),
      ].forEach(function (value) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.appendChild(td);
      });
      els.summaryBody.appendChild(tr);
    });
  }

  function convertDisplayedLengths(fromUnit, toUnit) {
    if (fromUnit === toUnit) {
      return;
    }
    const bite = Calc.convertLength(els.bite.value, fromUnit, toUnit);
    if (Number.isFinite(bite)) {
      els.bite.value = Calc.formatInputLength(Calc.toMm(bite, toUnit), toUnit);
    }
    Array.from(els.panelBody.querySelectorAll("tr")).forEach(function (row) {
      [".width", ".height"].forEach(function (selector) {
        const input = row.querySelector(selector);
        if (input.value === "") {
          return;
        }
        const converted = Calc.convertLength(input.value, fromUnit, toUnit);
        if (Number.isFinite(converted)) {
          input.value = Calc.formatInputLength(Calc.toMm(converted, toUnit), toUnit);
        }
      });
    });
  }

  function downloadCsv() {
    const takeoff = refresh();
    if (!takeoff.validRows.length) {
      setStatus("Add at least one valid panel before exporting.");
      return;
    }
    const csv = Calc.takeoffToCsv(takeoff);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);
    const job = (els.jobName.value.trim() || "glazing-takeoff")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const link = document.createElement("a");
    link.href = url;
    link.download = job + "-" + stamp + ".csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    persist(false);
    setStatus("CSV exported.");
  }

  function loadSample() {
    const unit = currentUnit();
    const sampleIn = [
      { mark: "WW-01", width: 48, height: 96, quantity: 8, glassType: "IGU" },
      { mark: "WW-02", width: 48, height: 30, quantity: 8, glassType: "Spandrel" },
      { mark: "WW-03", width: 36, height: 84, quantity: 4, glassType: "IGU" },
      { mark: "SL-01", width: 30, height: 72, quantity: 2, glassType: "Monolithic" },
    ];
    const panels = sampleIn.map(function (row) {
      return {
        id: blankPanel().id,
        mark: row.mark,
        width: unit === "mm" ? Calc.formatInputLength(Calc.toMm(row.width, "in"), "mm") : row.width,
        height: unit === "mm" ? Calc.formatInputLength(Calc.toMm(row.height, "in"), "mm") : row.height,
        quantity: row.quantity,
        glassType: row.glassType,
      };
    });
    els.jobName.value = els.jobName.value || "Sample elevation";
    if (unit === "in" && (!els.bite.value || Number(els.bite.value) === 0)) {
      els.bite.value = "0.5";
    }
    if (unit === "mm" && (!els.bite.value || Number(els.bite.value) === 0)) {
      els.bite.value = "12.7";
    }
    renderRows(panels);
    refresh();
    persist(false);
    setStatus("Sample takeoff loaded.");
  }

  els.addRow.addEventListener("click", function () {
    els.panelBody.appendChild(createRow(blankPanel()));
    refresh();
  });

  els.panelBody.addEventListener("input", refresh);
  els.panelBody.addEventListener("click", function (event) {
    const button = event.target.closest(".remove-row");
    if (!button) {
      return;
    }
    const row = button.closest("tr");
    row.remove();
    if (!els.panelBody.children.length) {
      els.panelBody.appendChild(createRow(blankPanel()));
    }
    refresh();
  });

  els.bite.addEventListener("input", refresh);
  els.weight.addEventListener("input", refresh);
  els.jobName.addEventListener("input", scheduleAutosave);

  let lastUnit = currentUnit();
  els.unitInputs.forEach(function (input) {
    input.addEventListener("change", function () {
      const next = currentUnit();
      convertDisplayedLengths(lastUnit, next);
      lastUnit = next;
      updateUnitLabels();
      refresh();
    });
  });

  els.loadSample.addEventListener("click", loadSample);
  els.exportCsv.addEventListener("click", downloadCsv);
  els.saveLocal.addEventListener("click", function () {
    persist(true);
  });
  els.loadLocal.addEventListener("click", function () {
    const stored = loadSaved();
    if (!stored) {
      setStatus("No saved takeoff found in this browser.");
      return;
    }
    applyState(stored);
    lastUnit = currentUnit();
    persist(false);
    setStatus("Loaded saved takeoff.");
  });
  els.clearAll.addEventListener("click", function () {
    if (!window.confirm("Clear the current takeoff?")) {
      return;
    }
    applyState(defaultState());
    lastUnit = currentUnit();
    persist(false);
    setStatus("Takeoff cleared.");
  });

  const stored = loadStored();
  applyState(stored || defaultState());
  lastUnit = currentUnit();
  if (stored) {
    setStatus("Restored last takeoff from this browser.");
  }
})();
