
from flask import Flask, request, jsonify, render_template
import pandas as pd
import joblib
import math

app = Flask(__name__)

# Load trained ML model
model = joblib.load("models/maternal_risk_model.pkl")

# Features required by the model
FEATURES = [
    "Age",
    "SystolicBP",
    "DiastolicBP",
    "BS",
    "BodyTemp",
    "HeartRate"
]


@app.route("/")
def home():
    return render_template("index.html")

@app.route("/api/predict", methods=["POST"])
def predict():

    try:
        input_data = request.get_json(silent=True)

        if not isinstance(input_data, dict):
            return jsonify({"error": "Please provide valid JSON data."}), 400

        # Check required fields
        missing = [
            feature for feature in FEATURES
            if feature not in input_data
        ]

        if missing:
            return jsonify({
                "error": "Missing required fields",
                "fields": missing
            }), 400

        # Convert values into numbers
        values = {}

        for feature in FEATURES:
            value = float(input_data[feature])

            if not math.isfinite(value):
                return jsonify({
                    "error": f"Invalid value for {feature}"
                }), 400

            values[feature] = value

        # Prepare input for ML model
        patient_data = pd.DataFrame(
            [values],
            columns=FEATURES
        )

        # Predict risk category
        prediction = model.predict(patient_data)[0]

        # Get model probability estimates
        probabilities = model.predict_proba(patient_data)[0]

        confidence = {
            str(label): round(float(prob), 4)
            for label, prob in zip(model.classes_, probabilities)
        }

        return jsonify({
            "success": True,
            "predicted_risk": str(prediction),
            "model_probabilities": confidence,
            "message": "Prediction generated successfully."
        })

    except (ValueError, TypeError):
        return jsonify({
            "error": "All health readings must be valid numbers."
        }), 400

    except Exception as e:
        return jsonify({
            "error": "Prediction could not be generated."
        }), 500


if __name__ == "__main__":
    app.run(debug=True)
