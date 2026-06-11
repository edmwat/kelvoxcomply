import pandas as pd
from pathlib import Path
from datetime import date
from sqlalchemy.orm import Session
from ..models.loan import Loan
from ..models.upload import Upload

# Maps flexible user column names → our internal field names
COLUMN_ALIASES = {
    "loan_id": ["loan_id", "loan id", "loanid", "account_number", "account no"],
    "borrower_name": ["borrower_name", "borrower name", "client name", "client_name", "name"],
    "borrower_id": ["borrower_id", "national id", "id_number", "national_id"],
    "loan_amount": ["loan_amount", "loan amount", "principal", "amount disbursed", "disbursed_amount"],
    "disbursement_date": ["disbursement_date", "disbursement date", "date disbursed", "issue_date"],
    "due_date": ["due_date", "due date", "maturity_date", "maturity date"],
    "outstanding_balance": ["outstanding_balance", "outstanding balance", "balance", "amount outstanding"],
    "days_in_arrears": ["days_in_arrears", "days in arrears", "arrears days", "dpa", "days past due"],
    "loan_status": ["loan_status", "loan status", "status"],
    "loan_officer": ["loan_officer", "loan officer", "officer", "relationship manager"],
    "product_type": ["product_type", "product type", "product", "loan product"],
}


def _normalise_columns(df: pd.DataFrame) -> pd.DataFrame:
    df.columns = [c.strip().lower() for c in df.columns]
    rename_map = {}
    for canonical, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in df.columns and canonical not in df.columns:
                rename_map[alias] = canonical
                break
    return df.rename(columns=rename_map)


def _parse_date(val) -> date | None:
    if pd.isna(val) or val == "":
        return None
    try:
        return pd.to_datetime(val, dayfirst=True).date()
    except Exception:
        return None


def _classify_status(row: pd.Series) -> str:
    if pd.notna(row.get("loan_status")):
        s = str(row["loan_status"]).strip().lower()
        if s in ("npl", "non-performing", "non performing"):
            return "npl"
        if s in ("written_off", "written off", "writeoff"):
            return "written_off"
        if s in ("closed", "repaid", "fully paid"):
            return "closed"
    days = row.get("days_in_arrears", 0) or 0
    if days >= 90:
        return "npl"
    return "active"


def validate_csv(contents: str) -> dict:
    """Parse CSV contents and return a validation report + row preview without saving."""
    import io
    try:
        df = pd.read_csv(io.StringIO(contents))
    except Exception as e:
        return {"valid": False, "error": f"Could not parse CSV: {e}", "preview": [], "summary": {}}

    df = _normalise_columns(df)

    required = {"loan_id", "borrower_name", "loan_amount"}
    found_columns = list(df.columns)
    missing_required = sorted(required - set(df.columns))
    optional = set(COLUMN_ALIASES.keys()) - required
    found_optional = sorted(optional & set(df.columns))

    row_issues = []
    if not missing_required:
        df["_loan_amount_num"] = pd.to_numeric(df["loan_amount"], errors="coerce")
        bad_amount = df["_loan_amount_num"].isna().sum()
        blank_name = df["borrower_name"].isna().sum() + (df["borrower_name"].astype(str).str.strip() == "").sum()
        if bad_amount:
            row_issues.append(f"{int(bad_amount)} row(s) have non-numeric loan_amount")
        if blank_name:
            row_issues.append(f"{int(blank_name)} row(s) have blank borrower_name")
        df = df.drop(columns=["_loan_amount_num"])

    preview_cols = [c for c in ["loan_id", "borrower_name", "loan_amount", "outstanding_balance",
                                 "days_in_arrears", "loan_status", "loan_officer"] if c in df.columns]
    preview = df[preview_cols].head(5).fillna("").astype(str).to_dict(orient="records")

    return {
        "valid": len(missing_required) == 0,
        "summary": {
            "total_rows": len(df),
            "columns_found": found_columns,
            "required_columns_missing": missing_required,
            "optional_columns_found": found_optional,
            "row_issues": row_issues,
        },
        "preview": preview,
    }


def ingest_csv(file_path: str, mfi_id: int, upload_id: int, db: Session) -> int:
    df = pd.read_csv(file_path)
    df = _normalise_columns(df)

    required = {"loan_id", "borrower_name", "loan_amount"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"CSV is missing required columns: {missing}")

    df["outstanding_balance"] = pd.to_numeric(df.get("outstanding_balance", df["loan_amount"]), errors="coerce").fillna(0)
    df["days_in_arrears"] = pd.to_numeric(df.get("days_in_arrears", 0), errors="coerce").fillna(0).astype(int)
    df["loan_amount"] = pd.to_numeric(df["loan_amount"], errors="coerce").fillna(0)

    loans = []
    for _, row in df.iterrows():
        loans.append(Loan(
            mfi_id=mfi_id,
            upload_id=upload_id,
            loan_id=str(row["loan_id"]),
            borrower_name=str(row["borrower_name"]),
            borrower_id=str(row["borrower_id"]) if "borrower_id" in row and pd.notna(row.get("borrower_id")) else None,
            loan_amount=float(row["loan_amount"]),
            disbursement_date=_parse_date(row.get("disbursement_date")),
            due_date=_parse_date(row.get("due_date")),
            outstanding_balance=float(row["outstanding_balance"]),
            days_in_arrears=int(row["days_in_arrears"]),
            loan_status=_classify_status(row),
            loan_officer=str(row["loan_officer"]) if "loan_officer" in row and pd.notna(row.get("loan_officer")) else None,
            product_type=str(row["product_type"]) if "product_type" in row and pd.notna(row.get("product_type")) else None,
        ))

    db.bulk_save_objects(loans)
    db.commit()
    return len(loans)
