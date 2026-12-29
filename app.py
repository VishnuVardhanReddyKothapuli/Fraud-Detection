from pathlib import Path

import numpy as np
import xgboost as xgb
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI()
model = xgb.Booster()
model.load_model(Path(__file__).parent / "model/fraud.ubj")
model.set_param({"nthread": 1})
threshold = float(model.attr("threshold"))


class Transaction(BaseModel):
    amount: float = Field(ge=0, le=1e9, strict=True)
    components: list[float] = Field(min_length=28, max_length=28)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict")
def predict(tx: Transaction):

    if not all(abs(v) <= 1000 for v in tx.components):
        raise HTTPException(422, "Invalid component")
    row = np.array([tx.components + [tx.amount]], dtype=np.float32)
    score = float(model.inplace_predict(row, iteration_range=(0, model.best_iteration + 1))[0])
    return {"score": score, "threshold": threshold, "review": score >= threshold}
