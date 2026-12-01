
// ========================================
// CANVAS AND HTML ELEMENTS
// ========================================

const canvas = document.getElementById("nanoporeCanvas");
const ctx = canvas.getContext("2d");

const graphCanvas = document.getElementById("graphCanvas");
const gctx = graphCanvas.getContext("2d");

const voltageInput = document.getElementById("voltage");
const diameterInput = document.getElementById("diameter");
const concentrationInput = document.getElementById("concentration");

const W = canvas.width;
const H = canvas.height;

const centerX = W / 2;
const membraneY = H / 2;
const membraneThickness = 40;

// ========================================
// SIMULATION PARAMETERS
// ========================================

let voltage = 180;
let poreDiameter = 5;
let concentration = 1;

let running = false;
let dnaActive = false;
let dnaY = 90;

let openCurrent = 0;
let measuredCurrent = 0;
let blockadeFraction = 0;

let ions = [];
let currentData = [];

const maxDataPoints = 350;
const dnaDiameter = 1.2;
const physicalMembraneThickness = 10e-9;

// ========================================
// CREATE IONS
// ========================================

function createIons() {

    ions = [];

    const count = Math.round(100 * concentration);

    for (let i = 0; i < count; i++) {

        let y = 65 + Math.random() * (H - 130);

        // Prevent ions from appearing inside membrane

        if (
            y > membraneY - membraneThickness / 2 &&
            y < membraneY + membraneThickness / 2
        ) {
            y = membraneY - membraneThickness / 2 - 10;
        }

        ions.push({
            x: 25 + Math.random() * (W - 50),
            y: y,
            charge: i % 2 === 0 ? 1 : -1
        });

    }

}

// ========================================
// PORE DIMENSIONS
// ========================================

function getPoreWidth() {

    // Visual scaling, not actual physical dimensions

    return poreDiameter * 9;

}

// ========================================
// DRAW BACKGROUND
// ========================================

function drawBackground() {

    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = "#0a1626";
    ctx.fillRect(0, 0, W, H);

    // Electrolyte chambers

    ctx.fillStyle = "#153247";
    ctx.fillRect(15, 45, W - 30, H - 90);

    // Negative electrode

    ctx.fillStyle = "#b0bac8";
    ctx.fillRect(100, 45, W - 200, 12);

    // Positive electrode

    ctx.fillStyle = "#b0bac8";
    ctx.fillRect(100, H - 57, W - 200, 12);

    // Electrode labels

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "16px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
        "− Negative Electrode",
        centerX,
        28
    );

    ctx.fillText(
        "+ Positive Electrode",
        centerX,
        H - 18
    );

    // Chamber labels

    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "15px Arial";

    ctx.fillText("CIS Chamber", 30, 85);
    ctx.fillText("TRANS Chamber", 30, H - 75);

}

// ========================================
// DRAW MEMBRANE AND NANOPORE
// ========================================

function drawMembrane() {

    const poreWidth = getPoreWidth();

    const leftEdge = centerX - poreWidth / 2;
    const rightEdge = centerX + poreWidth / 2;

    ctx.fillStyle = "#94a3b8";

    // Left membrane

    ctx.fillRect(
        15,
        membraneY - membraneThickness / 2,
        leftEdge - 15,
        membraneThickness
    );

    // Right membrane

    ctx.fillRect(
        rightEdge,
        membraneY - membraneThickness / 2,
        W - rightEdge - 15,
        membraneThickness
    );

    ctx.fillStyle = "#172033";
    ctx.font = "14px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
        "Membrane",
        leftEdge / 2,
        membraneY + 5
    );

    // Nanopore label

    ctx.fillStyle = "#ffffff";

    ctx.fillText(
        poreDiameter + " nm",
        centerX,
        membraneY - 30
    );

}

// ========================================
// UPDATE ION MOVEMENT
// ========================================

function updateIons(dt) {

    const poreWidth = getPoreWidth();

    const poreLeft = centerX - poreWidth / 2;
    const poreRight = centerX + poreWidth / 2;

    const top = membraneY - membraneThickness / 2;
    const bottom = membraneY + membraneThickness / 2;

    const driftSpeed = voltage * 0.28;

    ions.forEach(ion => {

        const oldX = ion.x;
        const oldY = ion.y;

        // Random thermal motion

        ion.x += (Math.random() - 0.5) * 100 * dt;
        ion.y += (Math.random() - 0.5) * 100 * dt;

        // K+ moves upward toward negative electrode
        // Cl- moves downward toward positive electrode

        ion.y -= ion.charge * driftSpeed * dt;

        // Simplified movement toward the pore

        if (Math.abs(ion.y - membraneY) < 100) {

            ion.x +=
                (centerX - ion.x) *
                (voltage / 180) *
                dt * 0.8;

        }

        // Prevent ions from crossing solid membrane

        const insideMembrane =
            ion.y > top && ion.y < bottom;

        const insidePore =
            ion.x > poreLeft + 3 &&
            ion.x < poreRight - 3;

        if (insideMembrane && !insidePore) {

            ion.x = oldX;
            ion.y = oldY;

        }

        // Chamber boundaries

        ion.x = Math.max(22, Math.min(W - 22, ion.x));

        // Recycle ions at electrodes

        if (ion.y < 62) {
            ion.y = H - 65;
        }

        if (ion.y > H - 62) {
            ion.y = 65;
        }

    });

}

// ========================================
// DRAW IONS
// ========================================

function drawIons() {

    ions.forEach(ion => {

        ctx.beginPath();

        ctx.arc(
            ion.x,
            ion.y,
            5,
            0,
            Math.PI * 2
        );

        ctx.fillStyle =
            ion.charge === 1
                ? "#38bdf8"
                : "#f5a742";

        ctx.fill();

        ctx.fillStyle = "#102238";
        ctx.font = "9px Arial";
        ctx.textAlign = "center";

        ctx.fillText(
            ion.charge === 1 ? "+" : "−",
            ion.x,
            ion.y + 3
        );

    });

}

// ========================================
// DNA TRANSLOCATION
// ========================================

function updateDNA(dt) {

    if (!dnaActive) return;

    // Prevent DNA from passing through a small pore

    if (poreDiameter <= dnaDiameter) {

        dnaY = Math.min(
            dnaY,
            membraneY - membraneThickness / 2 - 48
        );

        return;

    }

    // Negatively charged DNA moves downward

    dnaY += voltage * 0.35 * dt;

    // DNA exits the trans chamber

    if (dnaY - 45 > H - 55) {

        dnaActive = false;
        dnaY = 90;

    }

}

// ========================================
// DRAW DNA
// ========================================

function drawDNA() {

    if (!dnaActive) return;

    ctx.save();

    ctx.beginPath();
    ctx.rect(15, 58, W - 30, H - 116);
    ctx.clip();

    ctx.beginPath();

    for (let i = 0; i <= 90; i++) {

        const y = dnaY - 45 + i;

        const insidePore =
            Math.abs(y - membraneY) <
            membraneThickness / 2 + 5;

        const amplitude = insidePore
            ? Math.min(3, getPoreWidth() / 4)
            : 9;

        const x =
            centerX + Math.sin(i * 0.22) * amplitude;

        if (i === 0) {

            ctx.moveTo(x, y);

        } else {

            ctx.lineTo(x, y);

        }

    }

    ctx.strokeStyle = "#f472b6";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.restore();

}

// ========================================
// CALCULATE IONIC CURRENT
// ========================================

function calculateCurrent() {

    // Convert parameters into SI units

    const d = poreDiameter * 1e-9;
    const V = voltage / 1000;
    const L = physicalMembraneThickness;

    // Approximate conductivity of KCl
    // 1 M KCl ≈ 11 S/m near room temperature

    const conductivity = 11 * concentration;

    // Cylindrical pore resistance

    const poreResistance =
        4 * L /
        (conductivity * Math.PI * d * d);

    // Combined access resistance

    const accessResistance =
        1 / (conductivity * d);

    // Open pore current in nA

    openCurrent =
        V / (poreResistance + accessResistance) * 1e9;

    // Check whether DNA overlaps the sensing region

    const dnaInPore =
        dnaActive &&
        dnaY + 45 > membraneY - membraneThickness / 2 &&
        dnaY - 45 < membraneY + membraneThickness / 2;

    blockadeFraction = 0;

    if (dnaInPore && poreDiameter > dnaDiameter) {

        // Simplified excluded-area approximation

        blockadeFraction = Math.min(
            0.95,
            Math.pow(dnaDiameter / poreDiameter, 2)
        );

    }

    // Add illustrative measurement noise

    const noise =
        running
            ? (Math.random() - 0.5) * openCurrent * 0.015
            : 0;

    measuredCurrent = Math.max(
        0,
        openCurrent * (1 - blockadeFraction) + noise
    );

}

// ========================================
// UPDATE DISPLAY
// ========================================

function updateDisplay() {

    document.getElementById("openCurrent").textContent =
        openCurrent.toFixed(2) + " nA";

    document.getElementById("measuredCurrent").textContent =
        measuredCurrent.toFixed(2) + " nA";

    document.getElementById("blockade").textContent =
        (blockadeFraction * 100).toFixed(2) + "%";

    const status = document.getElementById("status");

    if (blockadeFraction > 0) {

        status.textContent =
            "DNA translocation — Current blockade";

        status.style.color = "#f472b6";

    } else if (
        dnaActive &&
        poreDiameter <= dnaDiameter
    ) {

        status.textContent =
            "Pore too small for DNA translocation";

        status.style.color = "#f5a742";

    } else if (dnaActive) {

        status.textContent =
            "DNA present in electrolyte chamber";

        status.style.color = "#38bdf8";

    } else {

        status.textContent =
            "Open pore — Ionic conduction";

        status.style.color = "#2dd4bf";

    }

}

// ========================================
// CURRENT GRAPH
// ========================================

function drawGraph() {

    const gw = graphCanvas.width;
    const gh = graphCanvas.height;

    const left = 75;
    const right = 25;
    const top = 20;
    const bottom = 45;

    const plotWidth = gw - left - right;
    const plotHeight = gh - top - bottom;

    gctx.clearRect(0, 0, gw, gh);

    gctx.fillStyle = "#0a1626";
    gctx.fillRect(0, 0, gw, gh);

    const maxCurrent = Math.max(
        0.1,
        openCurrent * 1.25,
        ...currentData.map(v => v * 1.1)
    );

    // Horizontal grid lines

    for (let i = 0; i <= 5; i++) {

        const y = top + plotHeight * i / 5;

        const value = maxCurrent * (1 - i / 5);

        gctx.beginPath();
        gctx.moveTo(left, y);
        gctx.lineTo(gw - right, y);

        gctx.strokeStyle = "#26374d";
        gctx.lineWidth = 1;
        gctx.stroke();

        gctx.fillStyle = "#94a3b8";
        gctx.font = "12px Arial";
        gctx.textAlign = "right";

        gctx.fillText(
            value.toFixed(2),
            left - 10,
            y + 4
        );

    }

    // Plot axes

    gctx.beginPath();
    gctx.moveTo(left, top);
    gctx.lineTo(left, gh - bottom);
    gctx.lineTo(gw - right, gh - bottom);
    gctx.strokeStyle = "#94a3b8";
    gctx.stroke();

    // Current trace

    gctx.beginPath();

    currentData.forEach((value, index) => {

        const x =
            left + index / (maxDataPoints - 1) * plotWidth;

        const y =
            top + plotHeight -
            value / maxCurrent * plotHeight;

        if (index === 0) {

            gctx.moveTo(x, y);

        } else {

            gctx.lineTo(x, y);

        }

    });

    gctx.strokeStyle = "#2dd4bf";
    gctx.lineWidth = 2;
    gctx.stroke();

    // Axis labels

    gctx.fillStyle = "#e2e8f0";
    gctx.font = "14px Arial";
    gctx.textAlign = "center";

    gctx.fillText(
        "Time (s)",
        gw / 2,
        gh - 10
    );

    gctx.save();
    gctx.translate(18, gh / 2);
    gctx.rotate(-Math.PI / 2);
    gctx.fillText("Current (nA)", 0, 0);
    gctx.restore();

    // Time ticks: 20 samples per second

    for (let i = 0; i <= 5; i++) {

        const x = left + plotWidth * i / 5;

        const t =
            (maxDataPoints - 1) / 20 * i / 5;

        gctx.fillStyle = "#94a3b8";
        gctx.font = "11px Arial";

        gctx.fillText(
            t.toFixed(1),
            x,
            gh - bottom + 16
        );

    }

}

// ========================================
// SLIDER EVENTS
// ========================================

voltageInput.addEventListener("input", () => {

    voltage = Number(voltageInput.value);

    document.getElementById("voltageValue").textContent =
        voltage + " mV";

});

diameterInput.addEventListener("input", () => {

    poreDiameter = Number(diameterInput.value);

    document.getElementById("diameterValue").textContent =
        poreDiameter + " nm";

});

concentrationInput.addEventListener("input", () => {

    concentration = Number(concentrationInput.value);

    document.getElementById("concentrationValue").textContent =
        concentration.toFixed(1) + " M";

    createIons();

});

// ========================================
// BUTTON EVENTS
// ========================================

document.getElementById("startBtn")
    .addEventListener("click", () => {

        running = true;

    });

document.getElementById("pauseBtn")
    .addEventListener("click", () => {

        running = false;

    });

document.getElementById("dnaBtn")
    .addEventListener("click", () => {

        dnaActive = true;
        dnaY = 90;
        running = true;

    });

document.getElementById("resetBtn")
    .addEventListener("click", () => {

        running = false;
        dnaActive = false;
        dnaY = 90;

        currentData = [];
        sampleAccumulator = 0;

        createIons();

    });

// ========================================
// MAIN ANIMATION LOOP
// ========================================

let lastTime = 0;
let sampleAccumulator = 0;

function animate(timestamp) {

    const dt = lastTime
        ? Math.min((timestamp - lastTime) / 1000, 0.05)
        : 0;

    lastTime = timestamp;

    if (running) {

        updateIons(dt);
        updateDNA(dt);

    }

    calculateCurrent();

    if (running) {

        sampleAccumulator += dt;

        while (sampleAccumulator >= 0.05) {

            currentData.push(measuredCurrent);

            if (currentData.length > maxDataPoints) {

                currentData.shift();

            }

            sampleAccumulator -= 0.05;

        }

    }

    drawBackground();
    drawMembrane();
    drawIons();
    drawDNA();

    updateDisplay();
    drawGraph();

    requestAnimationFrame(animate);

}

// ========================================
// INITIALIZE
// ========================================

createIons();

requestAnimationFrame(animate);
