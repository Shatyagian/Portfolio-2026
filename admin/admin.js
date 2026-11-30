(function () {
  "use strict";

  var rangeSelect = document.querySelector("[data-range]");
  var refreshButton = document.querySelector("[data-refresh]");
  var generated = document.querySelector("[data-generated]");
  var chart = document.querySelector("[data-chart]");

  var numberFormatter = new Intl.NumberFormat("id-ID");
  var dateFormatter = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });

  var TABLES = {
    pages: {
      source: "topPages",
      columns: [{ key: "count", numeral: true }]
    },
    events: {
      source: "topEvents",
      columns: [{ key: "count", numeral: true }]
    },
    referrers: {
      source: "referrers",
      columns: [{ key: "count", numeral: true }]
    },
    devices: {
      source: "devices",
      columns: [{ key: "count", numeral: true }]
    },
    browsers: {
      source: "browsers",
      columns: [{ key: "count", numeral: true }]
    },
    countries: {
      source: "countries",
      columns: [{ key: "count", numeral: true }]
    },
    contacts: {
      source: "contacts",
      rowLabel: "name",
      columns: [
        { key: "email" },
        { key: "message" },
        { key: "createdAt", format: "date" }
      ]
    }
  };

  function formatNumber(value) {
    return numberFormatter.format(Number(value) || 0);
  }

  function formatDate(value) {
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return dateFormatter.format(date);
  }

  function setGenerated(message, isError) {
    if (!generated) return;
    generated.textContent = message;
    generated.dataset.state = isError ? "error" : "ok";
  }

  function renderTotals(totals) {
    Object.keys(totals || {}).forEach(function (key) {
      var node = document.querySelector('[data-stat="' + key + '"]');
      if (node) node.textContent = formatNumber(totals[key]);
    });
  }

  function renderChart(series) {
    if (!chart) return;

    var points = Array.isArray(series) ? series : [];
    chart.replaceChildren();

    if (!points.length) {
      var empty = document.createElement("p");
      empty.className = "chart__empty";
      empty.textContent = "Belum ada aktivitas pada rentang ini.";
      chart.append(empty);
      chart.setAttribute("aria-label", "Belum ada aktivitas pada rentang ini.");
      return;
    }

    var max = points.reduce(function (result, point) {
      return Math.max(result, Number(point.pageviews) || 0, Number(point.visitors) || 0, Number(point.events) || 0);
    }, 1);

    var labelEvery = Math.max(1, Math.ceil(points.length / 12));

    points.forEach(function (point, index) {
      var group = document.createElement("div");
      group.className = "chart__group";

      var bars = document.createElement("div");
      bars.className = "chart__bars";

      ["pageviews", "visitors", "events"].forEach(function (key) {
        var value = Number(point[key]) || 0;
        var bar = document.createElement("span");
        bar.className = "chart__bar chart__bar--" + key;
        bar.style.height = Math.max(2, Math.round((value / max) * 100)) + "%";
        bar.title = key + ": " + formatNumber(value);
        bars.append(bar);
      });

      var label = document.createElement("span");
      label.className = "chart__label";
      if (index % labelEvery !== 0 && index !== points.length - 1) label.classList.add("chart__label--muted");
      label.textContent = String(point.day || "").slice(5);

      group.append(bars, label);
      chart.append(group);
    });

    chart.setAttribute(
      "aria-label",
      "Aktivitas harian. Tampilan tertinggi " + formatNumber(max) + " dalam satu hari."
    );
  }

  function renderTable(name, config, rows) {
    var table = document.querySelector('[data-table="' + name + '"]');
    if (!table) return;

    var body = table.querySelector("tbody");
    body.replaceChildren();

    var items = Array.isArray(rows) ? rows : [];

    if (!items.length) {
      var emptyRow = document.createElement("tr");
      emptyRow.className = "empty-row";
      var emptyCell = document.createElement("td");
      emptyCell.colSpan = config.columns.length + 1;
      emptyCell.textContent = "Belum ada data.";
      emptyRow.append(emptyCell);
      body.append(emptyRow);
      return;
    }

    items.forEach(function (item) {
      var row = document.createElement("tr");
      var heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = String(item[config.rowLabel || "label"] || "(tanpa nama)");
      row.append(heading);

      config.columns.forEach(function (column) {
        var cell = document.createElement("td");
        var value = item[column.key];

        if (column.format === "date") cell.textContent = formatDate(value);
        else if (column.numeral) {
          cell.textContent = formatNumber(value);
          cell.dataset.numeral = "true";
        } else cell.textContent = String(value || "—");

        row.append(cell);
      });

      body.append(row);
    });
  }

  function render(data) {
    renderTotals(data.totals);
    renderChart(data.timeseries);
    Object.keys(TABLES).forEach(function (name) {
      renderTable(name, TABLES[name], data[TABLES[name].source]);
    });

    setGenerated("Diperbarui " + formatDate(data.generatedAt), false);
  }

  async function load() {
    if (!rangeSelect || !refreshButton) return;

    var days = rangeSelect.value || "30";
    refreshButton.disabled = true;
    setGenerated("Memuat data…", false);

    try {
      var response = await fetch("/api/stats?range=" + encodeURIComponent(days), {
        headers: { accept: "application/json" },
        credentials: "same-origin"
      });

      if (response.status === 401) {
        throw new Error("Autentikasi diperlukan. Tutup tab, lalu buka kembali dashboard.");
      }
      if (response.status === 503) {
        throw new Error("Admin belum dikonfigurasi. Set ADMIN_USER dan ADMIN_PASS di Vercel.");
      }

      var payload = await response.json().catch(function () { return {}; });
      if (!response.ok) throw new Error(payload.error || "Statistik gagal dimuat.");

      render(payload);
    } catch (error) {
      setGenerated(error.message || "Statistik gagal dimuat.", true);
    } finally {
      refreshButton.disabled = false;
    }
  }

  if (refreshButton) refreshButton.addEventListener("click", load);
  if (rangeSelect) rangeSelect.addEventListener("change", load);

  load();
})();
