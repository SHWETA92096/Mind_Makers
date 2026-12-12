
import pandas as pd
import joblib
import os

from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, classification_report, confusion_matrix

# 1. Load cleaned dataset
data = pd.read_csv("dataset/cleaned_maternal_health.csv")

print("Dataset loaded successfully!")
print("Dataset shape:", data.shape)

# 2. Separate input features and target
X = data.drop("RiskLevel", axis=1)
y = data["RiskLevel"]

# 3. Split dataset into training and testing data
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print("\nTraining records:", len(X_train))
print("Testing records:", len(X_test))

# 4. Define ML algorithms
models = {
    "Decision Tree": DecisionTreeClassifier(
        random_state=42,
        class_weight="balanced"
    ),

    "Random Forest": RandomForestClassifier(
        n_estimators=200,
        random_state=42,
        class_weight="balanced"
    ),

    "Logistic Regression": Pipeline([
        ("scaler", StandardScaler()),
        ("classifier", LogisticRegression(
            max_iter=2000,
            class_weight="balanced"
        ))
    ])
}

# 5. Cross-validation and model comparison
cv = StratifiedKFold(
    n_splits=5,
    shuffle=True,
    random_state=42
)

results = {}
best_score = -1
best_model_name = None
best_model = None

print("\n========== MODEL COMPARISON ==========")

for name, model in models.items():

    scores = cross_val_score(
        model,
        X_train,
        y_train,
        cv=cv,
        scoring="f1_macro"
    )

    model.fit(X_train, y_train)

    predictions = model.predict(X_test)

    accuracy = accuracy_score(y_test, predictions)
    macro_f1 = f1_score(
        y_test,
        predictions,
        average="macro"
    )

    cv_score = scores.mean()

    results[name] = {
        "CV Macro F1": cv_score,
        "Test Accuracy": accuracy,
        "Test Macro F1": macro_f1
    }

    print(f"\nModel: {name}")
    print(f"Cross-validation Macro F1: {cv_score:.4f}")
    print(f"Test Accuracy: {accuracy:.4f}")
    print(f"Test Macro F1: {macro_f1:.4f}")

    # Select model using training cross-validation
    if cv_score > best_score:
        best_score = cv_score
        best_model_name = name
        best_model = model

# 6. Display best model results
print("\n========== BEST MODEL ==========")
print("Selected Model:", best_model_name)

final_predictions = best_model.predict(X_test)

print("\nClassification Report:")
print(classification_report(
    y_test,
    final_predictions,
    zero_division=0
))

print("Confusion Matrix:")
print(confusion_matrix(
    y_test,
    final_predictions,
    labels=best_model.classes_
))

# 7. Save trained model
os.makedirs("models", exist_ok=True)

joblib.dump(
    best_model,
    "models/maternal_risk_model.pkl"
)

print("\nModel saved successfully!")
print("Location: models/maternal_risk_model.pkl")
