# Credit card fraud detection

[Try the demo](https://card-review-xgb.vercel.app) · [API docs](https://fraud-api-production-2e599cd1.up.railway.app/docs) · [Training notebook](notebooks/fraud_detection.ipynb)

Select **Routine purchase** or **Unusual activity** to score a simulated transaction immediately. Change the amount in INR or EUR and select **Check example** to try another amount with the same features.

For custom inputs, open **Use a ULB dataset row** and paste one transaction from creditcard.csv without the header. The app extracts V1–V28 and the euro amount, ignoring Time and Class. Select **Check row**. Use only anonymized data.

XGBoost needs all 28 anonymized features. A receipt or bank statement alone cannot supply them. The score is not a calibrated probability.

## Test results

The last 55,135 distinct transactions contained 74 frauds. The model flagged 63 transactions, catching 53 frauds and missing 21. Ten legitimate transactions were flagged and 55,051 passed.

| Metric | Result |
| --- | ---: |
| Fraud precision | 84.13% |
| Fraud recall | 71.62% |
| Fraud F1 | 0.7737 |
| Average precision | 0.7799 |
| ROC AUC | 0.9855 |
| Accuracy | 99.9438% |
| False positive rate | 0.0182% |
| Review threshold | 0.868718 |
| Validation F1 | 0.8317 |

## Data and leakage checks

[Kaggle's ULB credit card fraud dataset](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud) contains 284,807 transactions from two days in 2013. There were no missing values. We kept the first occurrence of each input vector, removing 9,144 repeats including 1,081 exact duplicate rows. This can also remove genuine repeat purchases.

The notebook orders transactions by time and keeps equal timestamps together. Training used 165,398 rows. Validation used 55,130 rows for early stopping and threshold selection by fraud F1. Neither Time nor Class enters the model. The final period was reserved for evaluation.

The original PCA transform and card identities are unavailable, so we cannot audit the transform or rule out cardholder overlap. Results describe this short historical sample only.

## Run locally

Use Python 3.12 in a virtual environment. The saved model is included.

~~~sh
python -m pip install -r requirements.txt
python -m uvicorn app:app --reload
~~~

Open http://localhost:8000/docs to test the API. For the frontend, run the Vercel CLI with `vercel dev` in `frontend/`. Its rewrite points to the hosted API.

## Retrain

Download and extract `creditcard.csv` into `data/`. Install pandas 2.3.3, scikit-learn 1.8.0 and Jupyter alongside the API requirements. Run the notebook from `notebooks/` in order. It saves the threshold inside `model/fraud.ubj` (307,459 bytes). Restart the API after retraining.

## Deployment

Vercel serves `frontend/` from main. Railway runs FastAPI using the root Dockerfile and CPU-only XGBoost. The Railway deployment was uploaded manually. To update it, run `railway up --service fraud-api --environment production` from the repo root after linking the Railway project. Keep the 150.8 MB CSV and the archive out of Git and deployment uploads.
