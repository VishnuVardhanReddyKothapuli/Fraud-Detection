# Card fraud detection with XGBoost

[Try the demo](https://card-review-xgb.vercel.app) · [API docs](https://fraud-api-production-2e599cd1.up.railway.app/docs) · [Training notebook](notebooks/fraud_detection.ipynb)

Choose **Grocery run** or **Late-night shopping** for an instant example. To try your own scenario, enter the purchase amount, merchant category, time and distance from home to the merchant. For groceries, shopping and other purchases, choose online or in person. The dataset combines both channels for the remaining categories.

Enter the average of up to 10 previous purchases and the number of earlier payments in the last 24 hours. Exclude the current payment. Use zero for both if there is no history. INR is the default. The app converts both amounts to USD using the displayed reference rate. EUR and USD are also available.

This demo uses synthetic US purchases. The score is not a fraud probability. Currency conversion does not validate the model for Indian payments. Avoid entering personal or card details.

## Held-out test results

Of 555,719 purchases, 2,145 were simulated frauds. The model caught 1,831 and missed 314. It flagged 252 legitimate purchases and correctly passed 553,322.

| Metric | Result |
| --- | ---: |
| Fraud precision | 87.90% |
| Fraud recall | 85.36% |
| Fraud F1 | 0.8661 |
| Average precision | 0.9284 |
| ROC AUC | 0.9986 |
| Accuracy | 99.8981% |
| Balanced accuracy | 92.66% |
| False positive rate | 0.0455% |
| Review threshold | 0.830802 |
| Validation F1 | 0.9045 |

## Data and evaluation

[Kaggle card transactions](https://www.kaggle.com/datasets/kartik2112/fraud-detection) contains 1,852,394 simulated payments with unique transaction IDs and no missing values in the selected columns.

- Training used 1,097,693 payments before April 2020. Validation used the next 198,982 for early stopping and threshold selection by fraud F1. The original test file starts June 21, 2020.
- History uses only earlier payments on the same card, excluding timestamp ties. Earlier test purchases can inform subsequent history without their labels. Card numbers, transaction IDs, coordinates and fraud labels never enter the model as predictors.
- The model uses hour, category, rounded distance in km, amount, previous average, recent count and amount divided by the previous average with a $1 denominator floor.
- The split measures later transactions from the same simulator. Results may differ for new customers, real purchases, estimated inputs and distances beyond the simulated range.

## Run and retrain

Use Python 3.12 in a virtual environment. The saved model is included.

~~~sh
python -m pip install -r requirements.txt
python -m uvicorn app:app --reload
~~~

Open http://localhost:8000/docs to test the API. The frontend runs with `vercel dev` from `frontend/` and uses the hosted API by default.

To retrain, place `fraudTrain.csv` and `fraudTest.csv` in `data/`. Install pandas 2.3.3, scikit-learn 1.8.0 and Jupyter alongside the API requirements. Run the notebook from `notebooks/` in order. It saves the model, category order and threshold in `model/fraud.ubj` (899,866 bytes). Restart the API after retraining.

Vercel serves `frontend/` from main. Railway runs FastAPI with the root Dockerfile and CPU-only XGBoost. Redeploy manually with `railway up --service fraud-api --environment production` after linking the Railway project. Keep the CSV files and archive out of Git and deployments.
