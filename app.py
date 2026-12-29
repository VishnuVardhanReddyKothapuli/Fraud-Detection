from pathlib import Path

import numpy as np
import xgboost as xgb
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

app = FastAPI(title="Card transaction demo")
model = xgb.Booster()
model.load_model(Path(__file__).parent / "model/fraud.ubj")
model.set_param({"nthread": 1})
threshold = float(model.attr("threshold"))
categories = model.attr("categories").split(",")


class Transaction(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    amount: float = Field(gt=0, le=1e9, description="Purchase amount in USD")
    hour: int = Field(ge=0, le=23)
    category: str
    km: int = Field(ge=0, le=20040, description="Home to merchant distance")
    average: float = Field(ge=0, le=1e9, description="Average of up to 10 prior purchases in USD")
    recent: int = Field(ge=0, le=10000, description="Prior payments in 24 hours")


@app.get("/health")
def health():
    return {"status": "ok", "threshold": threshold, "categories": categories}


@app.post("/predict")
def predict(tx: Transaction):
    if tx.category not in categories:
        raise HTTPException(422, "Unknown merchant category")
    ratio = tx.amount / max(tx.average, 1)
    row = np.array([[tx.amount, tx.hour, categories.index(tx.category), tx.km,
                     tx.average, tx.recent, ratio]], dtype=np.float32)
    score = float(model.inplace_predict(row, iteration_range=(0, model.best_iteration + 1))[0])
    return {"score": score, "threshold": threshold, "review": score >= threshold}
