
import pandas as pd

# Load original dataset
data = pd.read_csv(
    "dataset/Maternal Health Risk Data Set.csv"
)

print("Original Dataset Shape:", data.shape)

# Remove exact duplicate records
data = data.drop_duplicates()

# Remove rows with missing values
data = data.dropna()

# Remove unnecessary spaces from column names
data.columns = data.columns.str.strip()

# Clean risk level labels
data["RiskLevel"] = data["RiskLevel"].str.strip().str.lower()

# Display cleaned dataset information
print("\nCleaned Dataset Shape:", data.shape)

print("\nMissing Values:")
print(data.isnull().sum())

print("\nDuplicate Records:")
print(data.duplicated().sum())

print("\nRisk Level Distribution:")
print(data["RiskLevel"].value_counts())

# Save cleaned dataset
data.to_csv(
    "dataset/cleaned_maternal_health.csv",
    index=False
)

print("\nCleaned dataset saved successfully!")
