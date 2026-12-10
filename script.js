// Machine Constants (50 MVA, 11 kV, 50 Hz, 4-Pole Synchronous Condenser)
const Vt = 11.0;        // Rated Line Voltage in kV
const Ra = 0.042;       // Armature Resistance (Ohms/phase)
const Xs = 0.68;        // Synchronous Reactance (Ohms/phase)
const Zs = Math.sqrt(Ra * Ra + Xs * Xs); // Synchronous Impedance (~0.681 Ohms)

let isStarted = false;
let isPowerOn = false;
let readings = [];

// Set today's date automatically
document.getElementById("stuDate").value = new Date().toLocaleDateString("en-IN");

// Mobile menu toggle
document.getElementById("menuBtn").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});

// Left Sidebar Navigation
function openSection(sectionId, btn) {
  document.querySelectorAll(".page-section").forEach(sec => sec.classList.remove("active"));
  document.getElementById(sectionId).classList.add("active");

  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  if (btn) {
    btn.classList.add("active");
  } else {
    document.querySelector(`.nav-btn[onclick*="'${sectionId}'"]`).classList.add("active");
  }
  document.getElementById("sidebar").classList.remove("open");
}

// Header Star Rating Click
document.querySelectorAll("#starBox span").forEach(star => {
  star.addEventListener("click", () => {
    const rating = parseInt(star.dataset.n);
    document.querySelectorAll("#starBox span").forEach(s => {
      s.innerHTML = parseInt(s.dataset.n) <= rating ? "&#9733;" : "&#9734;";
    });
  });
});

// Toggle Red Open Procedure Box
function toggleProcedure() {
  const box = document.getElementById("simProcBox");
  box.style.display = box.style.display === "none" ? "block" : "none";
}

// STEP 1: START Button
function startExperiment() {
  isStarted = true;
  document.getElementById("startBtn").disabled = true;
  document.getElementById("powerBtn").disabled = false;
  document.getElementById("testMode").disabled = false;
  document.getElementById("statusText").textContent = "Status: Ready — Click Power ON";
}

// STEP 2: Power ON / OFF
function togglePower() {
  isPowerOn = !isPowerOn;
  const pBtn = document.getElementById("powerBtn");
  const slider = document.getElementById("mainSlider");
  const numInput = document.getElementById("mainInput");
  const addBtn = document.getElementById("addBtn");

  if (isPowerOn) {
    pBtn.textContent = "Power: ON";
    pBtn.className = "btn green";
    slider.disabled = false;
    numInput.disabled = false;
    addBtn.disabled = false;
    calculateOutput();
  } else {
    pBtn.textContent = "Power: OFF";
    pBtn.className = "btn gray";
    slider.disabled = true;
    numInput.disabled = true;
    addBtn.disabled = true;
    document.getElementById("rotorWheel").className = "rotor-circle";
    document.getElementById("statusText").textContent = "Status: Power OFF";
  }
}

// Switch between No-Load & Blocked-Rotor Test
function changeMode() {
  const mode = document.getElementById("testMode").value;
  const slider = document.getElementById("mainSlider");
  const numInput = document.getElementById("mainInput");

  if (mode === "noload") {
    document.getElementById("inputLabel").innerHTML = "<strong>DC Field Current I<sub>f</sub> (A):</strong>";
    slider.min = 1; slider.max = 10; slider.step = 0.5; slider.value = 5;
    numInput.min = 1; numInput.max = 10; numInput.step = 0.5; numInput.value = 5;
  } else {
    document.getElementById("inputLabel").innerHTML = "<strong>Reduced Stator Voltage V<sub>br</sub> (kV):</strong>";
    slider.min = 0.2; slider.max = 2.2; slider.step = 0.2; slider.value = 1.0;
    numInput.min = 0.2; numInput.max = 2.2; numInput.step = 0.2; numInput.value = 1.0;
  }

  if (isPowerOn) calculateOutput();
}

// Sync Slider (Mouse) and Number Input (Keyboard)
function syncFromSlider() {
  document.getElementById("mainInput").value = document.getElementById("mainSlider").value;
  calculateOutput();
}

function syncFromNumber() {
  const slider = document.getElementById("mainSlider");
  const val = parseFloat(document.getElementById("mainInput").value);
  if (!isNaN(val)) {
    slider.value = Math.min(slider.max, Math.max(slider.min, val));
    calculateOutput();
  }
}

// Press Enter in input box to directly add reading to table
document.getElementById("mainInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && isPowerOn) {
    e.preventDefault();
    addReading();
  }
});

// Core Calculation Function
function calculateOutput() {
  const mode = document.getElementById("testMode").value;
  const val = parseFloat(document.getElementById("mainSlider").value);
  const wheel = document.getElementById("rotorWheel");

  if (mode === "noload") {
    wheel.className = "rotor-circle spinning";
    document.getElementById("statusText").textContent = "Status: Running at 1500 RPM (No-Load)";

    const Vph = (Vt * 1000) / Math.sqrt(3);
    const E0 = 13.5 * Math.tanh(val / 4.25); // kV
    const Eph = (E0 * 1000) / Math.sqrt(3);
    const Pnl = 240.0; // No-load loss in kW
    const Ia_active = (Pnl * 1000) / (Math.sqrt(3) * Vt * 1000);
    const Ia_reactive = (Eph - Vph) / Xs;
    const Ia = Math.hypot(Ia_active, Ia_reactive);
    const Q = (Math.sqrt(3) * Vt * Ia_reactive) / 1000; // MVAR

    let state = "Unity PF";
    if (Q > 0.8) state = "Over-Excited (Leading)";
    else if (Q < -0.8) state = "Under-Excited (Lagging)";

    document.getElementById("lbl1").textContent = "Armature Current (Ia)";
    document.getElementById("val1").textContent = Ia.toFixed(1) + " A";
    document.getElementById("lbl2").textContent = "No-Load Loss (Pnl)";
    document.getElementById("val2").textContent = Pnl.toFixed(1) + " kW";
    document.getElementById("lbl3").textContent = "Reactive Power (Q)";
    document.getElementById("val3").textContent = (Q >= 0 ? "+" : "") + Q.toFixed(2) + " MVAR";
    document.getElementById("lbl4").textContent = "Operating State";
    document.getElementById("val4").textContent = state;

    return {
      modeText: "No-Load",
      inputText: "If = " + val.toFixed(1) + " A",
      current: Ia.toFixed(1),
      power: Pnl.toFixed(1),
      output: (Q >= 0 ? "+" : "") + Q.toFixed(2) + " MVAR",
      extra: state
    };
  } else {
    wheel.className = "rotor-circle locked";
    document.getElementById("statusText").textContent = "Status: Rotor LOCKED (0 RPM)";

    const Vph = (val * 1000) / Math.sqrt(3);
    const Ibr = Vph / Zs;
    const Pbr = (3 * Ibr * Ibr * Ra) / 1000; // kW

    document.getElementById("lbl1").textContent = "Stator Current (Ibr)";
    document.getElementById("val1").textContent = Ibr.toFixed(1) + " A";
    document.getElementById("lbl2").textContent = "Input Power (Pbr)";
    document.getElementById("val2").textContent = Pbr.toFixed(1) + " kW";
    document.getElementById("lbl3").textContent = "Impedance (Zs)";
    document.getElementById("val3").textContent = Zs.toFixed(3) + " Ω";
    document.getElementById("lbl4").textContent = "Ra / Xs";
    document.getElementById("val4").textContent = `${Ra} Ω / ${Xs} Ω`;

    return {
      modeText: "Blocked-Rotor",
      inputText: "Vbr = " + val.toFixed(2) + " kV",
      current: Ibr.toFixed(1),
      power: Pbr.toFixed(1),
      output: "Zs = " + Zs.toFixed(3) + " Ω",
      extra: `Ra=${Ra}Ω, Xs=${Xs}Ω`,
      isBlocked: true
    };
  }
}

// Add Reading to Observation Table
function addReading() {
  const data = calculateOutput();
  readings.push(data);
  renderTable();
}

function renderTable() {
  const tbody = document.getElementById("tableBody");
  if (readings.length === 0) {
    tbody.innerHTML = `<tr id="emptyRow"><td colspan="8">No readings added yet.</td></tr>`;
    document.getElementById("finalResultBox").innerHTML =
      "<strong>Final Calculated Parameters:</strong> Record Blocked-Rotor readings to compute Z<sub>s</sub>, R<sub>a</sub>, and X<sub>s</sub>.";
    return;
  }

  tbody.innerHTML = readings.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${r.modeText}</td>
      <td>${r.inputText}</td>
      <td>${r.current}</td>
      <td>${r.power}</td>
      <td>${r.output}</td>
      <td>${r.extra}</td>
      <td class="no-print"><button class="btn red" style="padding:3px 8px;font-size:12px;" onclick="deleteRow(${i})">X</button></td>
    </tr>
  `).join("");

  const hasBlocked = readings.some(r => r.isBlocked);
  if (hasBlocked) {
    document.getElementById("finalResultBox").innerHTML =
      `<strong>Final Result:</strong> Synchronous Impedance (Z<sub>s</sub>) = <b>${Zs.toFixed(3)} &Omega;</b> |
       Armature Resistance (R<sub>a</sub>) = <b>${Ra.toFixed(3)} &Omega;</b> |
       Synchronous Reactance (X<sub>s</sub>) = <b>${Xs.toFixed(3)} &Omega;</b>`;
  }
}

function deleteRow(index) {
  readings.splice(index, 1);
  renderTable();
}

function clearTable() {
  readings = [];
  renderTable();
}

function resetSimulation() {
  isStarted = false;
  isPowerOn = false;
  document.getElementById("startBtn").disabled = false;
  document.getElementById("powerBtn").disabled = true;
  document.getElementById("powerBtn").textContent = "Power: OFF";
  document.getElementById("powerBtn").className = "btn gray";
  document.getElementById("testMode").disabled = true;
  document.getElementById("mainSlider").disabled = true;
  document.getElementById("mainInput").disabled = true;
  document.getElementById("addBtn").disabled = true;
  document.getElementById("rotorWheel").className = "rotor-circle";
  document.getElementById("statusText").textContent = "Status: Click START to begin";
  ["val1", "val2", "val3", "val4"].forEach(id => document.getElementById(id).textContent = "--");
}

// Print Result as PDF
function printPDF() {
  if (readings.length === 0) {
    alert("Please add at least one reading to the table before printing!");
    return;
  }
  window.print();
}

// =========================================================
// PRETEST & POSTTEST DATA (8 QUESTIONS EACH + EXPLANATIONS)
// =========================================================
const quizBank = {
  pre: [
    {
      q: "1. A synchronous condenser is a three-phase synchronous motor running at:",
      options: [
        "Full mechanical load",
        "No mechanical load",
        "Zero speed",
        "Half synchronous speed"
      ],
      ans: 1,
      exp: "A synchronous condenser runs at synchronous speed (Ns = 120f/P) without any mechanical load on its shaft. Its sole purpose is reactive power (MVAR) compensation and grid voltage control."
    },
    {
      q: "2. During the Blocked-Rotor Test, the rotor speed is maintained at:",
      options: [
        "1500 RPM",
        "750 RPM",
        "0 RPM (Mechanically locked)",
        "3000 RPM"
      ],
      ans: 2,
      exp: "In the Blocked-Rotor Test, the rotor shaft is mechanically locked at 0 RPM so that no rotational back-EMF is induced in the stator winding."
    },
    {
      q: "3. When a synchronous condenser is over-excited (If > If,rated), it supplies:",
      options: [
        "Leading reactive power (MVAR) to the grid",
        "Only mechanical shaft torque",
        "Lagging reactive power",
        "Direct current (DC)"
      ],
      ans: 0,
      exp: "When over-excited, internal induced EMF (E0) exceeds terminal voltage (Vt), causing the machine to draw leading current and inject reactive power (+Q MVAR) into the grid like a capacitor bank."
    },
    {
      q: "4. What is the synchronous speed of a 4-pole, 50 Hz synchronous condenser?",
      options: [
        "1000 RPM",
        "1500 RPM",
        "3000 RPM",
        "750 RPM"
      ],
      ans: 1,
      exp: "Using Ns = (120 × f) / P = (120 × 50) / 4 = 1500 RPM."
    },
    {
      q: "5. Which type of supply is used to excite the rotor field winding of a synchronous condenser?",
      options: [
        "Three-phase AC supply",
        "Single-phase AC supply",
        "Direct Current (DC) supply",
        "High-frequency pulse supply"
      ],
      ans: 2,
      exp: "The rotor field winding is excited with Direct Current (DC) to establish a steady magnetic field that magnetically locks with the rotating stator magnetic field."
    },
    {
      q: "6. What is the primary role of a large synchronous condenser in a power transmission network?",
      options: [
        "Converting AC power into DC power",
        "Dynamic voltage regulation and reactive power (MVAR) compensation",
        "Stepping up voltage like a power transformer",
        "Driving heavy mechanical loads"
      ],
      ans: 1,
      exp: "Synchronous condensers regulate grid voltage by smoothly absorbing or injecting MVAR and provide physical rotational inertia to stabilize renewable-integrated grids."
    },
    {
      q: "7. In a balanced three-phase star-connected synchronous condenser, phase voltage (Vph) is related to line-to-line voltage (VL) by:",
      options: [
        "Vph = √3 × VL",
        "Vph = VL",
        "Vph = VL / √3",
        "Vph = VL / 3"
      ],
      ans: 2,
      exp: "In a star (Y) connection, the phase voltage across each stator winding is equal to the line-to-line voltage divided by √3."
    },
    {
      q: "8. The V-curve of a synchronous condenser plots the relationship between:",
      options: [
        "Armature current (Ia) and DC field current (If) at constant terminal voltage",
        "Rotor speed and mechanical shaft torque",
        "Terminal voltage and supply frequency",
        "Core loss and ambient temperature"
      ],
      ans: 0,
      exp: "The V-curve plots armature current (Ia) against DC field current (If) at constant terminal voltage, forming a characteristic 'V' shape with minimum current at unity power factor."
    }
  ],
  post: [
    {
      q: "1. At Unity Power Factor (normal excitation), the armature current Ia on the V-curve is:",
      options: [
        "Minimum",
        "Maximum",
        "Infinite",
        "Zero"
      ],
      ans: 0,
      exp: "At normal excitation, the reactive current component is zero and the machine draws only the small active current needed to supply no-load core, friction, and windage losses—making Ia minimum."
    },
    {
      q: "2. Synchronous Reactance (Xs) is calculated from Synchronous Impedance (Zs) and Armature Resistance (Ra) using:",
      options: [
        "Xs = Zs + Ra",
        "Xs = √(Zs² − Ra²)",
        "Xs = Zs × Ra",
        "Xs = Zs − Ra"
      ],
      ans: 1,
      exp: "Since synchronous impedance is the vector sum Zs = √(Ra² + Xs²), rearranging the formula gives Xs = √(Zs² − Ra²)."
    },
    {
      q: "3. Why is a reduced voltage applied to the stator during the Blocked-Rotor Test?",
      options: [
        "To spin the rotor faster",
        "To increase magnetic core loss",
        "To limit stator current within a safe rated value",
        "To double the supply frequency"
      ],
      ans: 2,
      exp: "Because the rotor is stationary (0 RPM), there is no opposing back-EMF. Applying full rated voltage would cause dangerously high short-circuit current that could damage the stator windings."
    },
    {
      q: "4. An under-excited synchronous condenser (If < If,rated) behaves electrically like:",
      options: [
        "A shunt capacitor bank",
        "An inductive reactor absorbing reactive power (MVAR)",
        "A pure resistor",
        "An open circuit"
      ],
      ans: 1,
      exp: "When under-excited (E0 < Vt), the synchronous condenser draws lagging current from the supply and absorbs reactive power (−Q MVAR), behaving like an inductor to reduce high grid voltage."
    },
    {
      q: "5. During the No-Load Test, the small active power drawn from the supply primarily accounts for:",
      options: [
        "Mechanical shaft output power",
        "Core, friction, and windage losses",
        "Rotor braking losses",
        "External resistive load power"
      ],
      ans: 1,
      exp: "Since no mechanical load is connected to the shaft, the no-load input power (Pnl) supplies magnetic core losses and mechanical friction and windage losses."
    },
    {
      q: "6. From Blocked-Rotor Test measurements (Ibr and Pbr), the per-phase armature resistance (Ra) of a 3-phase star machine is calculated as:",
      options: [
        "Ra = Pbr / Ibr",
        "Ra = Pbr / (3 × Ibr²)",
        "Ra = 3 × Pbr × Ibr²",
        "Ra = √(Pbr / Ibr)"
      ],
      ans: 1,
      exp: "At reduced blocked-rotor voltage, core losses are negligible and total three-phase input power equals stator copper loss (Pbr = 3 × Ibr² × Ra), giving Ra = Pbr / (3 × Ibr²)."
    },
    {
      q: "7. In a large synchronous condenser, how does Synchronous Reactance (Xs) compare with Effective Armature Resistance (Ra)?",
      options: [
        "Xs is much larger than Ra (Xs ≫ Ra)",
        "Ra is much larger than Xs (Ra ≫ Xs)",
        "Xs and Ra are always equal",
        "Xs is zero at 50 Hz"
      ],
      ans: 0,
      exp: "Large synchronous machines are designed with very low stator resistance (Ra ≈ 0.042 Ω) to keep copper losses small, whereas leakage and armature reaction produce a much higher reactance (Xs ≈ 0.68 Ω)."
    },
    {
      q: "8. If the supply frequency increases from 50 Hz to 60 Hz during a Blocked-Rotor Test, the Synchronous Reactance (Xs = 2πfLs) will:",
      options: [
        "Decrease by 20%",
        "Remain unchanged",
        "Increase proportionally with frequency",
        "Drop to zero"
      ],
      ans: 2,
      exp: "Inductive reactance is directly proportional to frequency (Xs = 2πfLs), so raising frequency from 50 Hz to 60 Hz increases Xs and total synchronous impedance Zs."
    }
  ]
};

function renderQuiz(prefix) {
  const container = document.getElementById(prefix === "pre" ? "pretestContainer" : "posttestContainer");
  const questions = quizBank[prefix];

  container.innerHTML = questions.map((item, qIdx) => `
    <div class="quiz-box" id="${prefix}_box_${qIdx}">
      <div class="q-header">
        <p><strong>${item.q}</strong></p>
        <span class="q-badge" id="${prefix}_badge_${qIdx}"></span>
      </div>
      ${item.options.map((opt, oIdx) => `
        <label class="quiz-option" id="${prefix}_opt_${qIdx}_${oIdx}">
          <input type="radio" name="${prefix}_q_${qIdx}" value="${oIdx}" />
          ${String.fromCharCode(97 + oIdx)}) ${opt}
        </label>
      `).join("")}
      <div class="explanation-box" id="${prefix}_exp_${qIdx}" style="display:none;">
        <strong>Right Answer:</strong> ${String.fromCharCode(97 + item.ans)}) ${item.options[item.ans]}<br/>
        <strong>Explanation:</strong> ${item.exp}
      </div>
    </div>
  `).join("");
}

function submitQuiz(prefix) {
  const questions = quizBank[prefix];
  let score = 0;

  questions.forEach((item, qIdx) => {
    const selected = document.querySelector(`input[name="${prefix}_q_${qIdx}"]:checked`);
    const badge = document.getElementById(`${prefix}_badge_${qIdx}`);
    const expBox = document.getElementById(`${prefix}_exp_${qIdx}`);

    // Clear old option highlights
    item.options.forEach((_, oIdx) => {
      const lbl = document.getElementById(`${prefix}_opt_${qIdx}_${oIdx}`);
      lbl.classList.remove("opt-correct", "opt-wrong");
    });

    // Always highlight the right answer in green
    document.getElementById(`${prefix}_opt_${qIdx}_${item.ans}`).classList.add("opt-correct");

    if (selected) {
      const chosenIdx = parseInt(selected.value, 10);
      if (chosenIdx === item.ans) {
        score++;
        badge.textContent = "Correct ✓";
        badge.className = "q-badge correct";
      } else {
        document.getElementById(`${prefix}_opt_${qIdx}_${chosenIdx}`).classList.add("opt-wrong");
        badge.textContent = "Incorrect ✗";
        badge.className = "q-badge wrong";
      }
    } else {
      badge.textContent = "Not Answered";
      badge.className = "q-badge unanswered";
    }

    // Show explanation box
    expBox.style.display = "block";
  });

  const resEl = document.getElementById(prefix === "pre" ? "preResult" : "postResult");
  resEl.textContent = `Your Score: ${score} / ${questions.length} — Check the highlighted right answers and explanations above.`;
}

function resetQuiz(prefix) {
  renderQuiz(prefix);
  const resEl = document.getElementById(prefix === "pre" ? "preResult" : "postResult");
  resEl.textContent = "";
}

// Initialize Pretest & Posttest on page load
renderQuiz("pre");
renderQuiz("post");

// Feedback Form
function submitFeedback(e) {
  e.preventDefault();
  const name = document.getElementById("fbName").value;
  document.getElementById("fbResult").textContent = `Thank you, ${name}! Your feedback has been submitted.`;
  document.getElementById("fbForm").reset();
}