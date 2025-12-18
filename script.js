// === Helper: parsing angka dari textarea ===
function parseNumbers(text) {
  if (!text) return [];
  const parts = text
    .split(/[\r\n,; ]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const values = [];
  for (const p of parts) {
    const n = Number(p.replace(",", "."));
    if (Number.isFinite(n)) values.push(n);
  }
  return values;
}

// === SMA ===
function calcSMA(valuesDesc, n) {
  // valuesDesc: urutan dari paling baru -> paling lama
  if (valuesDesc.length < n) {
    return {
      ok: false,
      msg: `Data kurang. Butuh minimal ${n} periode, tersedia ${valuesDesc.length}.`,
    };
  }
  const recent = valuesDesc.slice(0, n); // n data terbaru
  const sum = recent.reduce((a, b) => a + b, 0);
  const avg = sum / n;
  return {
    ok: true,
    value: avg,
    sum,
    recent,
  };
}

// === WMA ===
function calcWMA(valuesDesc, n) {
  // valuesDesc: urutan dari paling baru -> paling lama
  if (valuesDesc.length < n) {
    return {
      ok: false,
      msg: `Data kurang. Butuh minimal ${n} periode, tersedia ${valuesDesc.length}.`,
    };
  }
  const recent = valuesDesc.slice(0, n); // n data terbaru
  // Bobot: n, n-1, ..., 1
  let pembilang = 0;
  let penyebut = 0;
  for (let i = 0; i < n; i++) {
    const w = n - i;
    pembilang += recent[i] * w;
    penyebut += w;
  }
  const wavg = pembilang / penyebut;
  return {
    ok: true,
    value: wavg,
    recent,
    pembilang,
    penyebut,
  };
}

// === Gambar chart di canvas ===
function drawChart(canvas, valuesAsc, forecast) {
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;

  // Ambil ukuran visual di layar (bukan dari width attribute yg bisa membesar terus)
  const rect = canvas.getBoundingClientRect();
  const logicalWidth = rect.width || 600;
  const logicalHeight = rect.height || 320;

  // Set resolusi internal canvas sesuai ukuran layar × DPR
  canvas.width = logicalWidth * dpr;
  canvas.height = logicalHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // warna mengikuti tema
  const isLight = document.body.classList.contains("theme-light");
  const bgChart = isLight ? "#f9fafb" : "#020617";
  const gridColor = isLight ? "#e5e7eb" : "#374151";
  const axisColor = isLight ? "#9ca3af" : "#374151";
  const textColor = isLight ? "#6b7280" : "#9ca3af";
  const dataLineColor = isLight ? "#2563eb" : "#38bdf8";
  const pointColor = dataLineColor;
  const forecastColor = isLight ? "#16a34a" : "#22c55e";

  // background
  ctx.fillStyle = bgChart;
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  if (!valuesAsc.length) {
    ctx.fillStyle = textColor;
    ctx.font = "12px system-ui";
    ctx.fillText(
      "Belum ada data. Isi data & klik Hitung Forecast untuk melihat grafik.",
      20,
      logicalHeight / 2
    );
    return;
  }

  const data = valuesAsc.slice();
  const minVal = Math.min(...data);
  const maxVal = Math.max(...data, forecast != null ? forecast : -Infinity);

  const paddingLeft = 40;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 30;

  const chartWidth = logicalWidth - paddingLeft - paddingRight;
  const chartHeight = logicalHeight - paddingTop - paddingBottom;

  ctx.strokeStyle = axisColor;
  ctx.lineWidth = 1;

  // axis Y + X
  ctx.beginPath();
  ctx.moveTo(paddingLeft, paddingTop);
  ctx.lineTo(paddingLeft, logicalHeight - paddingBottom);
  ctx.lineTo(logicalWidth - paddingRight, logicalHeight - paddingBottom);
  ctx.stroke();

  // scale
  const range = maxVal - minVal || 1;
  const yOf = (v) =>
    logicalHeight - paddingBottom - ((v - minVal) / range) * chartHeight;
  const n = data.length;
  const xOf = (i) => paddingLeft + chartWidth * (i / Math.max(1, n - 1));

  // grid horizontal & label Y
  ctx.font = "10px system-ui";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const v = minVal + t * range;
    const y = yOf(v);
    ctx.strokeStyle = gridColor;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, y);
    ctx.lineTo(logicalWidth - paddingRight, y);
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.fillText(v.toFixed(1), paddingLeft - 4, y);
  }

  // garis data
  ctx.strokeStyle = dataLineColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(xOf(0), yOf(data[0]));
  for (let i = 1; i < n; i++) {
    ctx.lineTo(xOf(i), yOf(data[i]));
  }
  ctx.stroke();

  // titik data
  ctx.fillStyle = pointColor;
  for (let i = 0; i < n; i++) {
    const x = xOf(i);
    const y = yOf(data[i]);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // forecast line
  if (forecast != null && Number.isFinite(forecast)) {
    const xLast = xOf(n - 1);
    const xNext = xOf(n - 1) + chartWidth / Math.max(3, n + 1);
    const yForecast = yOf(forecast);

    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = forecastColor;
    ctx.beginPath();
    ctx.moveTo(xLast, yForecast);
    ctx.lineTo(xNext, yForecast);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = forecastColor;
    ctx.font = "11px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(`Forecast ≈ ${forecast.toFixed(2)}`, xNext + 4, yForecast - 2);
  }
}

// === DOM ELEMENTS ===
const elData = document.getElementById("txtData");
const elLatestTop = document.getElementById("latestTop");
const elN = document.getElementById("n");
const elLead = document.getElementById("leadTime");
const elSafety = document.getElementById("safetyStock");
const elMethod = document.getElementById("method");
const elOnHand = document.getElementById("onhand");
const elBtnCalc = document.getElementById("btnCalc");
const elBtnClear = document.getElementById("btnClear");
const elBtnExample = document.getElementById("btnExample");
const elBtnCopy = document.getElementById("btnCopyScratch");
const outForecast = document.getElementById("outForecast");
const outPerDay = document.getElementById("outPerDay");
const outNeedLead = document.getElementById("outNeedLeadTime");
const outNeedTotal = document.getElementById("outNeedTotal");
const outOnHand = document.getElementById("outOnHand");
const outToOrder = document.getElementById("outToOrder");
const outMethod = document.getElementById("outMethod");const outParams = document.getElementById("outParams");
const outStatus = document.getElementById("outStatus");
const coretan = document.getElementById("coretan");
const canvas = document.getElementById("chart");
const elBtnTheme = document.getElementById("btnTheme");

// === MAIN CALC ===
function calc() {
  const nums = parseNumbers(elData.value);
  if (!nums.length) {
    outStatus.textContent = "Data masih kosong. Isi data penjualan dulu.";
    drawChart(canvas, [], null);
    coretan.textContent =
      'Belum ada perhitungan.\n\nIsi data penjualan, tentukan n, lead time, dan stok cadangan lalu klik "Hitung Forecast".';
    return;
  }

  const n = Number(elN.value);
  const leadTime = Number(elLead.value);
  const safety = Number(elSafety.value || 0);
  const method = elMethod.value;

  if (!Number.isInteger(n) || n <= 0) {
    outStatus.textContent = "Nilai n harus bilangan bulat positif.";
    return;
  }
  if (!Number.isInteger(leadTime) || leadTime <= 0) {
    outStatus.textContent = "Lead time harus bilangan bulat positif (hari).";
    return;
  }

  const valuesAsc = elLatestTop.checked ? nums.slice().reverse() : nums.slice(); // lama->baru
  const valuesDesc = valuesAsc.slice().reverse(); // baru->lama

  let result;
  let labelMethod;
  let scratch = "";

  scratch += "=== Ringkasan Data ===\n";
  scratch += `Jumlah data: ${valuesAsc.length} periode\n`;
  scratch += `Data (lama → baru): ${valuesAsc.join(", ")}\n\n`;
  scratch += `n = ${n}\n`;
  scratch += `Lead time = ${leadTime} hari\n`;
  scratch += `Stok cadangan = ${safety} unit\n\n`;

  if (method === "sma") {
    labelMethod = "Simple Moving Average (SMA)";
    result = calcSMA(valuesDesc, n);
    if (!result.ok) {
      outStatus.textContent = result.msg;
      coretan.textContent = scratch + result.msg;
      drawChart(canvas, valuesAsc, null);
      return;
    }

    const { recent, sum, value } = result;
    scratch += "=== Perhitungan SMA ===\n";
    scratch += `Ambil ${n} data terbaru: ${recent.join(", ")}\n`;
    scratch += `SMA = (jumlah data terbaru) / n\n`;
    scratch += `    = (${recent.join(" + ")}) / ${n}\n`;
    scratch += `    = ${sum.toFixed(2)} / ${n}\n`;
    scratch += `    = ${value.toFixed(4)}\n\n`;
  } else {
    labelMethod = "Weighted Moving Average (WMA)";
    result = calcWMA(valuesDesc, n);
    if (!result.ok) {
      outStatus.textContent = result.msg;
      coretan.textContent = scratch + result.msg;
      drawChart(canvas, valuesAsc, null);
      return;
    }
    const { recent, pembilang, penyebut, value } = result;
    scratch += "=== Perhitungan WMA ===\n";
    scratch += `Ambil ${n} data terbaru: ${recent.join(", ")}\n`;
    scratch += `Bobot: ${Array.from({ length: n }, (_, i) => n - i).join(
      ", "
    )}\n`;
    scratch += `WMA = (Σ(data × bobot)) / (Σ bobot)\n`;

    const terms = [];
    for (let i = 0; i < n; i++) {
      const w = n - i;
      terms.push(`${recent[i]}×${w}`);
    }

    scratch += `    = (${terms.join(" + ")}) / ${penyebut}\n`;
    scratch += `    = ${pembilang.toFixed(2)} / ${penyebut}\n`;
    scratch += `    = ${value.toFixed(4)}\n\n`;
  }

  const forecast = result.value;
  const perDay = forecast / 7; // asumsi 1 periode = 7 hari
  const needLead = perDay * leadTime;
  const totalNeed = needLead + safety;
  const onHand = Math.max(
  0,
  parseInt(elOnHand.value === "" ? "0" : elOnHand.value, 10)
);
const toOrder = Math.max(0, Math.ceil(totalNeed) - onHand);


  scratch += "=== Konversi ke kebutuhan stok ===\n";
  scratch += `Asumsi: 1 periode = 7 hari\n`;
  scratch += `Rata-rata per hari ≈ forecast / 7\n`;
  scratch += `    = ${forecast.toFixed(4)} / 7\n`;
  scratch += `    = ${perDay.toFixed(4)}\n\n`;
  scratch += `Kebutuhan selama lead time (${leadTime} hari)\n`;
  scratch += `    ≈ ${perDay.toFixed(4)} × ${leadTime}\n`;
  scratch += `    = ${needLead.toFixed(4)}\n\n`;
  scratch += `Total kebutuhan (termasuk stok cadangan ${safety})\n`;
  scratch += `    ≈ ${needLead.toFixed(4)} + ${safety}\n`;
  scratch += `    = ${totalNeed.toFixed(4)}\n`;

  scratch += "\n=== Saran Restock ===\n";
  scratch += `Stok saat ini: ${onHand} unit\n`;
  scratch += `Total kebutuhan (termasuk cadangan): ${totalNeed.toFixed(
    2
  )} unit\n`;
  scratch += `Saran restock ≈ ${toOrder} unit\n`;


  // OUTPUT UI
  outForecast.textContent = `${forecast.toFixed(2)} unit`;
  outPerDay.textContent = `${perDay.toFixed(2)} unit/hari`;
  outNeedLead.textContent = `${needLead.toFixed(2)} unit`;
  outNeedTotal.textContent = `${totalNeed.toFixed(2)} unit`;
  outOnHand.textContent = `${onHand} unit`;
  outToOrder.textContent = `${toOrder} unit`;
  outMethod.textContent = labelMethod;

  outParams.textContent = `Metode: ${labelMethod}. n = ${n}, lead time = ${leadTime} hari, stok cadangan = ${safety} unit. Data yang dipakai: ${valuesAsc.length} periode.`;
  outStatus.textContent = `Perhitungan berhasil. Forecast dihitung dari ${n} data penjualan terbaru.`;

  coretan.textContent = scratch;

  drawChart(canvas, valuesAsc, forecast);
}

// === EVENT LISTENERS ===
elBtnCalc.addEventListener("click", calc);

elBtnClear.addEventListener("click", () => {
  elData.value = "";
  elN.value = "";
  elLead.value = "";
  elSafety.value = "";
  outForecast.textContent = "-";
  outPerDay.textContent = "-";
  outNeedLead.textContent = "-";
  outNeedTotal.textContent = "-";
  outMethod.textContent = "-";
  outParams.textContent = "-";
  outStatus.textContent = "Belum ada perhitungan.";
  coretan.textContent =
    'Belum ada perhitungan. Isi data lalu klik "Hitung Forecast".';
  drawChart(canvas, [], null);
  elOnHand.value = "";
  outOnHand.textContent = "-";
  outToOrder.textContent = "-";

});

elBtnExample.addEventListener("click", () => {
  elData.value = "10\n12\n9\n11\n13\n15\n14\n16\n18\n17";
  elN.value = "3";
  elLead.value = "7";
  elSafety.value = "20";
  elLatestTop.checked = false;
  calc();
});

elBtnCopy.addEventListener("click", () => {
  const text = coretan.textContent || "";
  if (!text.trim()) return;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => {
        alert("Coretan berhasil disalin ke clipboard.");
      },
      () => {
        alert(
          "Gagal menyalin ke clipboard. Kamu bisa blok teksnya dan salin manual."
        );
      }
    );
  } else {
    // fallback
    const tmp = document.createElement("textarea");
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    try {
      document.execCommand("copy");
      alert("Coretan berhasil disalin ke clipboard.");
    } catch (e) {
      alert(
        "Gagal menyalin ke clipboard. Kamu bisa blok teksnya dan salin manual."
      );
    }
    document.body.removeChild(tmp);
  }
});

// === THEME TOGGLE (DARK / LIGHT) ===
const THEME_KEY = "stocklens-theme";

function applyTheme(theme) {
  const body = document.body;
  const finalTheme = theme === "light" ? "light" : "dark";

  if (finalTheme === "light") {
    body.classList.add("theme-light");
  } else {
    body.classList.remove("theme-light");
  }

  localStorage.setItem(THEME_KEY, finalTheme);

  if (elBtnTheme) {
    const icon = elBtnTheme.querySelector(".switch-icon");
    if (icon) {
      icon.textContent = finalTheme === "light" ? "☀️" : "🌙";
    }
  }

  // redraw chart dengan warna & ukuran baru
  const nums = parseNumbers(elData.value);
  const valuesAsc = elLatestTop.checked ? nums.slice().reverse() : nums.slice();
  const fText = outForecast.textContent || "";
  const match = fText.match(/[\d.]+/);
  const fNum = match ? parseFloat(match[0]) : NaN;
  drawChart(canvas, valuesAsc, isNaN(fNum) ? null : fNum);
}

// Inisialisasi dari localStorage / default dark
const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
applyTheme(savedTheme);

// Klik tombol buat ganti tema
if (elBtnTheme) {
  elBtnTheme.addEventListener("click", () => {
    const isLight = document.body.classList.contains("theme-light");
    applyTheme(isLight ? "dark" : "light");
  });
}

// === REDRAW CHART ON RESIZE ===
window.addEventListener("resize", () => {
  const nums = parseNumbers(elData.value);
  if (!nums.length) {
    drawChart(canvas, [], null);
    return;
  }
  const valuesAsc = elLatestTop.checked ? nums.slice().reverse() : nums.slice();

  const fText = outForecast.textContent || "";
  const match = fText.match(/[\d.]+/);
  const fNum = match ? parseFloat(match[0]) : NaN;

  drawChart(canvas, valuesAsc, isNaN(fNum) ? null : fNum);
});

// Initial draw kosong
drawChart(canvas, [], null);
