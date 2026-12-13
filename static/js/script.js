
// ==========================================
// MIND MAKERS - MATERNAL HEALTH MONITORING
// ==========================================


// 1. GET HTML ELEMENTS

const predictionForm = document.getElementById("predictionForm");
const predictBtn = document.getElementById("predictBtn");
const resultSection = document.getElementById("resultSection");

const riskResult = document.getElementById("riskResult");
const resultMessage = document.getElementById("resultMessage");
const probabilityResults = document.getElementById("probabilityResults");
const vitalsList = document.getElementById("vitalsList");

const assistantSummary = document.getElementById("assistantSummary");
const assistantActions = document.getElementById("assistantActions");


// 2. INITIAL PAGE STATE

let latestPredictionData = null;
let assessmentHistory = [];

if (resultSection) {
    resultSection.hidden = true;
    resultSection.style.display = "none";
}

if (assistantSummary) {
    assistantSummary.textContent =
        "Complete a risk assessment to receive insights here.";
}

if (assistantActions) {
    assistantActions.innerHTML = `
        <li>Enter maternal health measurements.</li>
        <li>Review the prediction with a qualified healthcare professional.</li>
    `;
}


// 3. LOAD SAVED ASSESSMENT HISTORY

try {
    const savedHistory = localStorage.getItem("assessmentHistory");

    assessmentHistory = savedHistory
        ? JSON.parse(savedHistory)
        : [];

    if (!Array.isArray(assessmentHistory)) {
        assessmentHistory = [];
    }

} catch (error) {
    console.error("Could not load assessment history:", error);
    assessmentHistory = [];
}


// 4. FORMAT RISK LABEL

function formatRisk(value) {
    return String(value)
        .replace(/\b\w/g, letter => letter.toUpperCase());
}


// 5. CONVERT PROBABILITY TO PERCENTAGE

function getPercentage(value) {
    let percentage = Number(value);

    if (!Number.isFinite(percentage)) {
        return 0;
    }

    if (percentage > 0 && percentage <= 1) {
        percentage *= 100;
    }

    return Math.max(0, Math.min(100, percentage));
}


// 6. GET RISK CATEGORY

function getRiskCategory(label) {
    const risk = String(label).toLowerCase();

    if (risk.includes("high")) return "high";
    if (risk.includes("mid")) return "mid";

    return "low";
}


// 7. HANDLE PREDICTION FORM

if (predictionForm) {

    predictionForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (!predictionForm.checkValidity()) {
            predictionForm.reportValidity();
            return;
        }

        // Collect the six input values.

        const inputData = {
            Age: Number(document.getElementById("age").value),
            SystolicBP: Number(document.getElementById("systolic").value),
            DiastolicBP: Number(document.getElementById("diastolic").value),
            BS: Number(document.getElementById("bloodSugar").value),
            BodyTemp: Number(document.getElementById("bodyTemp").value),
            HeartRate: Number(document.getElementById("heartRate").value)
        };


        // AGE VALIDATION: 10 TO 70, WHOLE NUMBERS ONLY

        if (
            !Number.isInteger(inputData.Age) ||
            inputData.Age < 10 ||
            inputData.Age > 70
        ) {
            alert("Please enter a valid age between 10 and 70 years.");
            document.getElementById("age").focus();
            return;
        }


        // Validate all numeric values.

        if (Object.values(inputData).some(value => !Number.isFinite(value))) {
            alert("Please enter valid numbers in all six fields.");
            return;
        }


        // Show loading state.

        predictBtn.disabled = true;

        predictBtn.innerHTML =
            '<i class="fa-solid fa-spinner fa-spin"></i> Analyzing...';


        try {

            // Send data to Flask backend.

            const response = await fetch("/api/predict", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(inputData)
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Prediction failed.");
            }

            if (!data.predicted_risk) {
                throw new Error("The server did not return a risk prediction.");
            }

            showResult(data, inputData);

        } catch (error) {

            console.error("Prediction error:", error);

            alert(
                "Unable to generate prediction.\n\n" +
                error.message +
                "\n\nPlease check that the Flask application is running."
            );

        } finally {

            predictBtn.disabled = false;

            predictBtn.innerHTML =
                '<i class="fa-solid fa-brain"></i> Predict Maternal Risk';
        }
    });
}


// 8. DISPLAY PREDICTION RESULT

function showResult(data, inputData) {

    const risk = String(data.predicted_risk).toLowerCase();

    latestPredictionData = {
        risk: risk,
        probabilities: data.model_probabilities || {},
        inputs: inputData
    };

    riskResult.textContent = formatRisk(risk);

    const category = getRiskCategory(risk);

    riskResult.className = "risk-result " + category;

    resultMessage.textContent = data.message ||
        "The machine learning model has generated a prediction.";

    showProbabilities(
        data.model_probabilities,
        probabilityResults
    );

    displayVitalReadings(inputData);

    updateAssistant(risk, inputData);

    addAssessmentToHistory(inputData, risk);

    resultSection.hidden = false;
    resultSection.style.display = "";

    resultSection.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}


// 9. DISPLAY INDIVIDUAL VITAL READINGS

function displayVitalReadings(inputData) {

    vitalsList.innerHTML = "";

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


    // Blood pressure screening information.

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


// 10. DISPLAY PREDICTION PROBABILITIES

function showProbabilities(probabilities, container) {

    container.innerHTML = "<h4>Prediction Probabilities</h4>";

    if (
        !probabilities ||
        typeof probabilities !== "object" ||
        Object.keys(probabilities).length === 0
    ) {
        container.innerHTML +=
            "<p>Probability information is unavailable.</p>";

        return;
    }

    for (const [label, value] of Object.entries(probabilities)) {

        const percentage = getPercentage(value);
        const category = getRiskCategory(label);

        const row = document.createElement("div");
        row.className = "probability-row";

        const labelDiv = document.createElement("div");
        labelDiv.className = "probability-label";

        const name = document.createElement("span");
        name.textContent = formatRisk(label);

        const percentageText = document.createElement("strong");
        percentageText.textContent = percentage.toFixed(1) + "%";

        labelDiv.appendChild(name);
        labelDiv.appendChild(percentageText);

        const track = document.createElement("div");
        track.className = "progress-track";

        const fill = document.createElement("div");
        fill.className = "progress-fill " + category;
        fill.style.width = percentage + "%";

        track.appendChild(fill);

        row.appendChild(labelDiv);
        row.appendChild(track);

        container.appendChild(row);
    }
}


// 11. MATERNAL HEALTH ASSISTANT

function updateAssistant(risk, inputData) {

    let message = "";
    let recommendations = [];

    const systolicWarning = Number(inputData.SystolicBP) >= 140;
    const diastolicWarning = Number(inputData.DiastolicBP) >= 90;

    const bpWarning = systolicWarning || diastolicWarning;


    if (risk.includes("high")) {

        message =
            "The machine learning model classified this assessment as HIGH RISK.";

        recommendations = [
            "Arrange prompt assessment by a qualified healthcare professional.",
            "Share the recorded readings with the healthcare team.",
            "Follow the clinician's referral instructions.",
            "Do not delay medical attention if concerning symptoms occur."
        ];

    } else if (risk.includes("mid")) {

        message =
            "The machine learning model classified this assessment as MID RISK.";

        recommendations = [
            "Arrange a clinical review of the readings.",
            "Continue monitoring as advised by a healthcare professional.",
            "Record changes in maternal health measurements.",
            "Seek medical attention if concerning symptoms develop."
        ];

    } else {

        message =
            "The machine learning model classified this assessment as LOW RISK.";

        recommendations = [
            "Continue routine antenatal check-ups.",
            "Review readings with a healthcare professional.",
            "Continue regular maternal health monitoring.",
            "Seek medical attention if concerning symptoms develop."
        ];
    }


    // Independent blood pressure screening check.

    if (bpWarning) {

        message +=
            " A separate blood pressure screening flag has also been detected.";

        recommendations.unshift(
            "BLOOD PRESSURE WARNING: The entered reading meets or exceeds the 140/90 mmHg threshold."
        );

        recommendations.unshift(
            "Arrange prompt clinical assessment and confirmation of the blood pressure reading, following local referral protocols."
        );
    }


    assistantSummary.textContent = message;

    assistantActions.innerHTML = "";

    recommendations.forEach(function (item) {

        const li = document.createElement("li");
        li.textContent = item;

        assistantActions.appendChild(li);
    });
}


// 12. DASHBOARD STATISTICS

function updateDashboardStats() {

    const totalAssessments = assessmentHistory.length;

    const lowCount = assessmentHistory.filter(
        item => String(item.risk).toLowerCase().includes("low")
    ).length;

    const midCount = assessmentHistory.filter(
        item => String(item.risk).toLowerCase().includes("mid")
    ).length;

    const highCount = assessmentHistory.filter(
        item => String(item.risk).toLowerCase().includes("high")
    ).length;

    document.getElementById("totalAssessments").textContent =
        totalAssessments;

    document.getElementById("lowCount").textContent =
        lowCount;

    document.getElementById("midCount").textContent =
        midCount;

    document.getElementById("highCount").textContent =
        highCount;
}


// 13. SAVE ASSESSMENT HISTORY

function addAssessmentToHistory(inputData, risk) {

    const assessment = {

        number: assessmentHistory.length + 1,

        date: new Date().toLocaleString(),

        age: inputData.Age,

        bloodPressure:
            inputData.SystolicBP + "/" + inputData.DiastolicBP,

        risk: risk
    };

    assessmentHistory.push(assessment);

    try {

        localStorage.setItem(
            "assessmentHistory",
            JSON.stringify(assessmentHistory)
        );

    } catch (error) {

        console.error("Could not save assessment history:", error);
    }

    updateDashboardStats();
    displayAssessmentHistory();
}


// 14. DISPLAY ASSESSMENT HISTORY

function displayAssessmentHistory() {

    const historyTableBody =
        document.getElementById("historyTableBody");

    if (!historyTableBody) return;

    historyTableBody.innerHTML = "";

    if (assessmentHistory.length === 0) {

        historyTableBody.innerHTML =
            '<tr><td colspan="5">No assessments yet.</td></tr>';

        return;
    }

    assessmentHistory.slice().reverse().forEach(function (item) {

        const row = document.createElement("tr");

        const riskClass = getRiskCategory(item.risk);

        const values = [
            item.number,
            item.date,
            item.age,
            item.bloodPressure
        ];

        values.forEach(function (value) {

            const cell = document.createElement("td");
            cell.textContent = value;

            row.appendChild(cell);
        });

        const riskCell = document.createElement("td");

        const riskLabel = document.createElement("span");

        riskLabel.className = "history-risk " + riskClass;
        riskLabel.textContent = item.risk;

        riskCell.appendChild(riskLabel);
        row.appendChild(riskCell);

        historyTableBody.appendChild(row);
    });
}


// 15. NEW ASSESSMENT BUTTON

const newAssessmentBtn =
    document.getElementById("newAssessmentBtn");

if (newAssessmentBtn) {

    newAssessmentBtn.addEventListener("click", function () {

        predictionForm.reset();

        latestPredictionData = null;

        resultSection.hidden = true;
        resultSection.style.display = "none";

        predictionForm.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    });
}


// 16. MATERNAL DANGER SIGNS

const checkDangerSignsBtn =
    document.getElementById("checkDangerSignsBtn");

const dangerSignsResult =
    document.getElementById("dangerSignsResult");


if (checkDangerSignsBtn && dangerSignsResult) {

    checkDangerSignsBtn.addEventListener("click", function () {

        const selectedSymptoms = document.querySelectorAll(
            ".danger-symptom:checked"
        );

        const symptoms = Array.from(selectedSymptoms).map(
            checkbox => checkbox.value
        );

        dangerSignsResult.hidden = false;

        if (symptoms.length > 0) {

            dangerSignsResult.className = "emergency";

            const heading = document.createElement("h3");
            heading.textContent =
                "Danger Signs Detected – Urgent Attention";

            const description = document.createElement("p");
            description.textContent =
                "The following warning signs were selected:";

            const list = document.createElement("ul");

            symptoms.forEach(function (symptom) {

                const item = document.createElement("li");
                item.textContent = symptom;

                list.appendChild(item);
            });

            const action = document.createElement("p");

            action.textContent =
                "Arrange immediate medical assessment and urgent referral according to local clinical protocols. Do not wait for an ML prediction.";

            dangerSignsResult.innerHTML = "";

            dangerSignsResult.appendChild(heading);
            dangerSignsResult.appendChild(description);
            dangerSignsResult.appendChild(list);
            dangerSignsResult.appendChild(action);

            return;
        }

        dangerSignsResult.className = "clear";

        dangerSignsResult.textContent =
            "No danger signs were selected. This does not mean the pregnancy is medically safe. Continue appropriate antenatal care and seek medical help if warning signs develop.";
    });
}


// 17. RESTORE DASHBOARD AND HISTORY ON PAGE LOAD

updateDashboardStats();
displayAssessmentHistory();


// 18. SIDEBAR ACTIVE NAVIGATION

const navLinks = document.querySelectorAll(".nav-link");

const pageSections = document.querySelectorAll(
    "#dashboard, #assessment, #history, #assistant"
);


// Highlight the clicked navigation link.

navLinks.forEach(function (link) {

    link.addEventListener("click", function () {

        navLinks.forEach(function (navLink) {
            navLink.classList.remove("active");
        });

        this.classList.add("active");
    });
});


// Update active link while scrolling.

function updateActiveNavigation() {

    let currentSection = "dashboard";

    pageSections.forEach(function (section) {

        const sectionTop = section.getBoundingClientRect().top;

        if (sectionTop <= 160) {
            currentSection = section.id;
        }
    });

    navLinks.forEach(function (link) {

        link.classList.remove("active");

        if (link.getAttribute("href") === "#" + currentSection) {
            link.classList.add("active");
        }
    });
}

window.addEventListener("scroll", updateActiveNavigation);

updateActiveNavigation();


// ==========================================
// END OF SCRIPT
// ==========================================
