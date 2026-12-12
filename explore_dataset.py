
import pandas as pd

# Load the team's dataset
file_path = "dataset/Maternal Health Risk Data Set.csv"

data = pd.read_csv(file_path)

# Display dataset information
print("\n========== DATASET INFORMATION ==========")

print("\nFirst 5 Records:")
print(data.head())

print("\nDataset Shape:")
print(data.shape)

print("\nColumn Names:")
print(data.columns.tolist())

print("\nData Types:")
print(data.dtypes)

print("\nMissing Values:")
print(data.isnull().sum())

print("\nDuplicate Records:")
print(data.duplicated().sum())

print("\nRisk Level Distribution:")
print(data["RiskLevel"].value_counts())

print("\nStatistical Summary:")
print(data.describe())

print("\nDataset Loaded Successfully!")
