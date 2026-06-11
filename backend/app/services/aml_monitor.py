"""
AML monitoring: flags transactions matching FRC/CBK suspicious activity criteria.
Generates Suspicious Transaction Report (STR) data for submission within 48 hours.
"""
import pandas as pd
from datetime import date
from sqlalchemy.orm import Session
from ..models.transaction import Transaction
from ..models.upload import Upload

# CBK/FRC thresholds
LARGE_CASH_THRESHOLD = 1_000_000       # KES 1M — mandatory reporting
STRUCTURING_THRESHOLD = 900_000        # Just below 1M — possible structuring
RAPID_MOVEMENT_HOURS = 24
RAPID_MOVEMENT_COUNT = 3               # 3+ transactions same borrower same day

AML_RULES: list[tuple[str, callable]] = [
    (
        "Large cash transaction (≥ KES 1,000,000) — FRC mandatory report",
        lambda row: row.get("amount", 0) >= LARGE_CASH_THRESHOLD,
    ),
    (
        "Possible structuring — multiple transactions just below KES 1,000,000",
        lambda row: STRUCTURING_THRESHOLD <= row.get("amount", 0) < LARGE_CASH_THRESHOLD,
    ),
    (
        "Round-number large transaction — possible layering",
        lambda row: row.get("amount", 0) >= 500_000 and row.get("amount", 0) % 100_000 == 0,
    ),
    (
        "Unusual repayment — amount exceeds original loan balance",
        lambda row: row.get("transaction_type", "").lower() == "repayment"
                    and row.get("amount", 0) > row.get("loan_amount", float("inf")),
    ),
]


def _apply_rules(row: dict) -> list[str]:
    return [reason for reason, rule in AML_RULES if rule(row)]


def flag_transactions(transactions_df: pd.DataFrame) -> pd.DataFrame:
    """Apply AML rules to a dataframe of transactions. Returns df with flag columns added."""
    df = transactions_df.copy()
    df["is_flagged"] = False
    df["flag_reason"] = ""

    for idx, row in df.iterrows():
        reasons = _apply_rules(row.to_dict())
        if reasons:
            df.at[idx, "is_flagged"] = True
            df.at[idx, "flag_reason"] = "; ".join(reasons)

    # Rapid-movement rule: same borrower_id, same date, 3+ transactions
    if "borrower_id" in df.columns and "transaction_date" in df.columns:
        counts = df.groupby(["borrower_id", "transaction_date"]).size().reset_index(name="count")
        rapid = counts[counts["count"] >= RAPID_MOVEMENT_COUNT]
        for _, r in rapid.iterrows():
            mask = (df["borrower_id"] == r["borrower_id"]) & (df["transaction_date"] == r["transaction_date"])
            df.loc[mask, "is_flagged"] = True
            existing = df.loc[mask, "flag_reason"].iloc[0]
            note = "Rapid transaction movement — 3+ transactions same borrower same day"
            df.loc[mask, "flag_reason"] = (existing + "; " + note).strip("; ")

    return df


def ingest_transactions_csv(file_path: str, mfi_id: int, upload_id: int, db: Session) -> dict:
    df = pd.read_csv(file_path)
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]

    required = {"transaction_id", "amount"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Transaction CSV missing columns: {missing}")

    df["amount"] = pd.to_numeric(df["amount"], errors="coerce").fillna(0)
    df = flag_transactions(df)

    records = []
    for _, row in df.iterrows():
        t = Transaction(
            mfi_id=mfi_id,
            upload_id=upload_id,
            transaction_id=str(row["transaction_id"]),
            borrower_name=str(row.get("borrower_name", "")),
            borrower_id=str(row.get("borrower_id", "")) if pd.notna(row.get("borrower_id")) else None,
            transaction_date=pd.to_datetime(row.get("transaction_date"), errors="coerce").date()
                             if pd.notna(row.get("transaction_date")) else None,
            transaction_type=str(row.get("transaction_type", "")).lower(),
            amount=float(row["amount"]),
            channel=str(row.get("channel", "")),
            reference=str(row.get("reference", "")) if pd.notna(row.get("reference")) else None,
            is_flagged=bool(row["is_flagged"]),
            flag_reason=str(row["flag_reason"]) if row["is_flagged"] else None,
        )
        records.append(t)

    db.bulk_save_objects(records)
    db.commit()
    flagged = [r for r in records if r.is_flagged]
    return {"total": len(records), "flagged": len(flagged)}


def get_flagged_summary(mfi_id: int, db: Session) -> list[dict]:
    flagged = (
        db.query(Transaction)
        .filter(Transaction.mfi_id == mfi_id, Transaction.is_flagged == True)
        .order_by(Transaction.transaction_date.desc())
        .all()
    )
    return [
        {
            "id": t.id,
            "transaction_id": t.transaction_id,
            "borrower_name": t.borrower_name,
            "borrower_id": t.borrower_id,
            "date": str(t.transaction_date),
            "type": t.transaction_type,
            "amount": t.amount,
            "channel": t.channel,
            "flag_reason": t.flag_reason,
            "str_generated": t.str_generated,
        }
        for t in flagged
    ]
