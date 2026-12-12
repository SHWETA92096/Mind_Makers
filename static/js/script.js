
const predictionForm = document.getElementById("predictionForm");
const predictBtn = document.getElementById("predictBtn");
const resultSection = document.getElementById("resultSection");

// Load saved assessment history
let assessmentHistory = [];

try {
    assessmentHistory = JSON.parse(
        localStorage.getItem("assessmentHistory") || "[]"
    );

    if (!Array.isArray(assessmentHistory)) {
        assessmentHistory = [];
    }
} catch (error) {
    assessmentHistory = [];
}

// Restore dashboard counts from saved assessments
let totalAssessments = assessmentHistory.length;

let lowCount = assessmentHistory.filter(
    item => item.risk.toLowerCase().includes("low")
).length;

let midCount = assessmentHistory.filter(
    item => item.risk.toLowerCase().includes("mid")
).length;

let highCount = assessmentHistory.filter(
    item => item.risk.toLowerCase().includes("high")
).length;

let latestPredictionData = null;

// Handle prediction form
predictionForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const inputData = {
        Age: Number(document.getElementById("age").value),
        SystolicBP: Number(document.getElementById("systolic").value),
        DiastolicBP: Number(document.getElementById("diastolic").value),
        BS: Number(document.getElementById("bloodSugar").value),
        BodyTemp: Number(document.getElementById("bodyTemp").value),
        HeartRate: Number(document.getElementById("heartRate").value)
    };

    predictBtn.disabled = true;
    predictBtn.textContent = "Analyzing...";

    try {
        const response = await fetch("/api/predict", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(inputData)
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Prediction failed");
        }

        showResult(data, inputData);

    } catch (error) {
        alert("Error: " + error.message);
        console.error(error);

    } finally {
        predictBtn.disabled = false;
        predictBtn.innerHTML =
            '<i class="fa-solid fa-brain"></i> Predict Maternal Risk';
    }
});


// Display prediction result
function showResult(data, inputData) {

    const risk = String(data.predicted_risk).toLowerCase();

    const riskResult = document.getElementById("riskResult");
    const resultMessage = document.getElementById("resultMessage");
    const probabilityResults = document.getElementById("probabilityResults");

    riskResult.textContent = formatRisk(risk);

    if (risk.includes("high")) {
        riskResult.className = "risk-result high";
        highCount++;
    } else if (risk.includes("mid")) {
        riskResult.className = "risk-result mid";
        midCount++;
    } else {
        riskResult.className = "risk-result low";
        lowCount++;
    }

    totalAssessments++;

    document.getElementById("totalAssessments").textContent = totalAssessments;
    document.getElementById("lowCount").textContent = lowCount;
    document.getElementById("midCount").textContent = midCount;
    document.getElementById("highCount").textContent = highCount;

    resultMessage.textContent = data.message ||
        "The model has generated a risk prediction.";

    latestPredictionData = {
    risk: risk,
    probabilities: data.model_probabilities,
    inputs: inputData
};

addAssessmentToHistory(inputData, risk);

    showProbabilities(data.model_probabilities, probabilityResults);

    // Display individual health readings
    displayVitalReadings(inputData);

    // Update assistant with model result and BP screening flag
    updateAssistant(risk, inputData);

    resultSection.hidden = false;

    resultSection.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}


// Display individual vital readings
function displayVitalReadings(inputData) {

    const vitalsList = document.getElementById("vitalsList");

    const systolicWarning = Number(inputData.SystolicBP) >= 140;
    const diastolicWarning = Number(inputData.DiastolicBP) >= 90;

    const readings = [
        {
            name: "Mother's Age",
            value: inputData.Age,
            unit: "years",
            warning: false
        },
        {
            name: "Systolic BP",
            value: inputData.SystolicBP,
            unit: "mmHg",
            warning: systolicWarning
        },
        {
            name: "Diastolic BP",
            value: inputData.DiastolicBP,
            unit: "mmHg",
            warning: diastolicWarning
        },
        {
            name: "Blood Sugar",
            value: inputData.BS,
            unit: "mmol/L",
            warning: false
        },
        {
            name: "Body Temperature",
            value: inputData.BodyTemp,
            unit: "dataset unit",
            warning: false
        },
        {
            name: "Heart Rate",
            value: inputData.HeartRate,
            unit: "bpm",
            warning: false
        }
    ];

    vitalsList.innerHTML = "";

    readings.forEach(function (reading) {

        const card = document.createElement("div");
        card.className = "vital-item";

        const heading = document.createElement("h4");
        heading.textContent = reading.name;

        const value = document.createElement("p");
        value.className = "vital-value";
        value.textContent = reading.value + " " + reading.unit;

        const status = document.createElement("span");

        if (reading.warning) {
            status.className = "vital-status warning";
            status.textContent = "BP threshold flag";
        } else if (
            reading.name === "Systolic BP" ||
            reading.name === "Diastolic BP"
        ) {
            status.className = "vital-status";
            status.textContent = "No flag from this reading";
        } else {
            status.className = "vital-status";
            status.textContent = "Recorded – review";
        }

        card.appendChild(heading);
        card.appendChild(value);
        card.appendChild(status);

        vitalsList.appendChild(card);
    });

    const warningMessage = document.createElement("p");
    warningMessage.className = "bp-warning-message";

    if (systolicWarning || diastolicWarning) {

        warningMessage.textContent =
            "Blood pressure screening flag: the entered reading meets or exceeds the 140/90 mmHg threshold. Arrange prompt clinical assessment and confirmation by a healthcare professional.";

    } else {

        warningMessage.textContent =
            "No blood pressure threshold flag was detected by this simple check. This does not confirm that the reading is medically safe.";
    }

    vitalsList.appendChild(warningMessage);
}


// Display probability bars
function showProbabilities(probabilities, container) {

    container.innerHTML = "<h4>Prediction Probabilities</h4>";

    if (!probabilities || Object.keys(probabilities).length === 0) {
        container.innerHTML +=
            "<p>Probability information is unavailable.</p>";
        return;
    }

    for (const [label, value] of Object.entries(probabilities)) {

        let percentage = Number(value);

        if (percentage <= 1) {
            percentage = percentage * 100;
        }

        percentage = Math.max(0, Math.min(100, percentage));

        let category = label.toLowerCase().includes("high")
            ? "high"
            : label.toLowerCase().includes("mid")
                ? "mid"
                : "low";

        const row = document.createElement("div");
        row.className = "probability-row";

        row.innerHTML = `
            <div class="probability-label">
                <span>${formatRisk(label)}</span>
                <strong>${percentage.toFixed(1)}%</strong>
            </div>

            <div class="progress-track">
                <div class="progress-fill ${category}"
                     style="width: ${percentage}%">
                </div>
            </div>
        `;

        container.appendChild(row);
    }
}


// Maternal Health Assistant
function updateAssistant(risk, inputData) {

    const summary = document.getElementById("assistantSummary");
    const actions = document.getElementById("assistantActions");

    let message = "";
    let recommendations = [];

    const systolicWarning = Number(inputData.SystolicBP) >= 140;
    const diastolicWarning = Number(inputData.DiastolicBP) >= 90;

    const bpWarning = systolicWarning || diastolicWarning;


    // First show the ML prediction
    if (risk.includes("high")) {

        message = "The machine learning model classified this assessment as HIGH RISK.";

        recommendations = [
            "Arrange prompt assessment by a qualified healthcare professional.",
            "Share the recorded readings with the healthcare team.",
            "Follow the clinician's referral instructions.",
            "Do not delay medical attention if concerning symptoms occur."
        ];

    } else if (risk.includes("mid")) {

        message = "The machine learning model classified this assessment as MID RISK.";

        recommendations = [
            "Arrange a clinical review of the readings.",
            "Continue monitoring as advised by a healthcare professional.",
            "Record changes in maternal health measurements.",
            "Seek medical attention if concerning symptoms develop."
        ];

    } else {

        message = "The machine learning model classified this assessment as LOW RISK.";

        recommendations = [
            "Continue routine antenatal check-ups.",
            "Review readings with a healthcare professional.",
            "Continue regular maternal health monitoring.",
            "Seek medical attention if concerning symptoms develop."
        ];
    }


    // Independently check blood pressure
    if (bpWarning) {

        message +=
            " A separate blood pressure screening flag has also been detected.";

        recommendations.unshift(
            "BLOOD PRESSURE WARNING: The entered reading meets or exceeds 140/90 mmHg."
        );

        recommendations.unshift(
            "Arrange prompt clinical assessment and confirmation of the blood pressure reading, following local referral protocols."
        );
    }


    summary.textContent = message;

    actions.innerHTML = "";

    recommendations.forEach(function (item) {

        const li = document.createElement("li");
        li.textContent = item;

        actions.appendChild(li);
    });
}


// Format risk label
function formatRisk(value) {

    return String(value).replace(/\b\w/g, function (letter) {
        return letter.toUpperCase();
    });
}


// New assessment button
const newAssessmentBtn = document.getElementById("newAssessmentBtn");

if (newAssessmentBtn) {

    newAssessmentBtn.addEventListener("click", function () {

        predictionForm.reset();
        resultSection.hidden = true;

        predictionForm.scrollIntoView({
            behavior: "smooth"
        });
    });
}



// Maternal Danger Signs and Emergency Escalation


const checkDangerSignsBtn = document.getElementById("checkDangerSignsBtn");
const dangerSignsResult = document.getElementById("dangerSignsResult");

if (checkDangerSignsBtn && dangerSignsResult) {
    checkDangerSignsBtn.addEventListener("click", function () {

        const selectedSymptoms = document.querySelectorAll(
            ".danger-symptom:checked"
        );

        dangerSignsResult.hidden = false;

        if (!latestPredictionData) {
            dangerSignsResult.className = "emergency";
            dangerSignsResult.innerHTML = `
                <h3>ML Prediction Not Available</h3>
                <p>Please complete a maternal health assessment first.
                Enter the vital measurements and click Predict Risk
                to get the ML model's prediction.</p>
                <p>Do not delay medical care if a danger sign is present.</p>
            `;
            return;
        }

        const risk = latestPredictionData.risk;
        const probabilities = latestPredictionData.probabilities;

        const symptoms = Array.from(selectedSymptoms).map(
            checkbox => checkbox.value
        );

        const probabilityHTML = Object.entries(probabilities)
            .map(([label, value]) => `
                <p><strong>${label}:</strong> ${Number(value).toFixed(1)}%</p>
            `)
            .join("");

        if (symptoms.length > 0) {

            dangerSignsResult.className = "emergency";

            dangerSignsResult.innerHTML = `
                <h3>⚠️ Danger Signs Detected – Urgent Attention</h3>

                <p><strong>Selected warning signs:</strong></p>
                <ul>
                    ${symptoms.map(symptom => `<li>${symptom}</li>`).join("")}
                </ul>

                <hr>

                <h3>ML Model Prediction</h3>
                <h2>${risk}</h2>

                <p>The machine learning model predicts
                <strong>${risk}</strong> based on the entered
                maternal physiological measurements.</p>

                <h3>Prediction Probabilities</h3>
                ${probabilityHTML}

                <hr>

                <h3>System Interpretation</h3>
                <p>The selected symptoms are additional warning signs.
                They are not inputs to the current ML model and do not
                change its prediction.</p>

                <h3>Recommended Action</h3>
                <p>Arrange immediate medical assessment and urgent
                referral according to local clinical protocols.
                Do not wait for another ML prediction.</p>
            `;

        } else {

            dangerSignsResult.className = "clear";

            dangerSignsResult.innerHTML = `
                <h3>No Danger Signs Selected</h3>

                <h3>Latest ML Model Prediction</h3>
                <h2>${risk}</h2>

                <p>The model predicts ${risk} based on the entered
                physiological measurements.</p>

                <h3>Prediction Probabilities</h3>
                ${probabilityHTML}

                <p>No symptoms were selected. This does not mean
                the pregnancy is medically safe. Continue routine
                antenatal care and seek medical help if warning
                signs develop.</p>
            `;
        }
    });
}



function addAssessmentToHistory(inputData, risk) {

    const assessment = {
        number: assessmentHistory.length + 1,
        date: new Date().toLocaleString(),
        age: inputData.Age,
        bloodPressure: `${inputData.SystolicBP}/${inputData.DiastolicBP}`,
        risk: risk
    };

    // Save assessment in memory
    assessmentHistory.push(assessment);

    // Save assessment permanently in this browser
    localStorage.setItem(
        "assessmentHistory",
        JSON.stringify(assessmentHistory)
    );

    // Update dashboard counts
    updateDashboardStats();

    // Update history table
    displayAssessmentHistory();
}


// Update dashboard statistics
function updateDashboardStats() {

    totalAssessments = assessmentHistory.length;

    lowCount = assessmentHistory.filter(
        item => item.risk.toLowerCase().includes("low")
    ).length;

    midCount = assessmentHistory.filter(
        item => item.risk.toLowerCase().includes("mid")
    ).length;

    highCount = assessmentHistory.filter(
        item => item.risk.toLowerCase().includes("high")
    ).length;

    document.getElementById("totalAssessments").textContent = totalAssessments;
    document.getElementById("lowCount").textContent = lowCount;
    document.getElementById("midCount").textContent = midCount;
    document.getElementById("highCount").textContent = highCount;
}


// Display saved assessment history
function displayAssessmentHistory() {

    const historyTableBody = document.getElementById("historyTableBody");

    if (!historyTableBody) return;

    historyTableBody.innerHTML = "";

    if (assessmentHistory.length === 0) {
        historyTableBody.innerHTML =
            '<tr><td colspan="5">No assessments yet.</td></tr>';
        return;
    }

    assessmentHistory.slice().reverse().forEach(item => {

        const row = document.createElement("tr");

        const riskClass = item.risk.toLowerCase().includes("high")
            ? "high"
            : item.risk.toLowerCase().includes("mid")
                ? "mid"
                : "low";

        const values = [
            item.number,
            item.date,
            item.age,
            item.bloodPressure
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const riskCell = document.createElement("td");
        const riskLabel = document.createElement("span");

        riskLabel.className = `history-risk ${riskClass}`;
        riskLabel.textContent = item.risk;

        riskCell.appendChild(riskLabel);
        row.appendChild(riskCell);

        historyTableBody.appendChild(row);
    });
}

// Restore saved dashboard and history when page loads
updateDashboardStats();
displayAssessmentHistory();

