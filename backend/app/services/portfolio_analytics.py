from sqlalchemy.orm import Session
from sqlalchemy import func
from ..models.loan import Loan
from ..models.upload import Upload


def get_portfolio_summary(mfi_id: int, db: Session) -> dict:
    loans = db.query(Loan).filter(Loan.mfi_id == mfi_id).all()
    if not loans:
        return {}

    total_loans = len(loans)
    total_portfolio = sum(l.loan_amount for l in loans)
    total_outstanding = sum(l.outstanding_balance for l in loans)

    npl_loans = [l for l in loans if l.loan_status == "npl"]
    npl_count = len(npl_loans)
    npl_balance = sum(l.outstanding_balance for l in npl_loans)
    npl_rate = (npl_balance / total_outstanding * 100) if total_outstanding > 0 else 0

    arrears_30 = [l for l in loans if 30 <= l.days_in_arrears < 60]
    arrears_60 = [l for l in loans if 60 <= l.days_in_arrears < 90]
    arrears_90 = [l for l in loans if l.days_in_arrears >= 90]

    written_off = [l for l in loans if l.loan_status == "written_off"]
    write_off_amount = sum(l.loan_amount for l in written_off)

    by_officer: dict[str, dict] = {}
    for l in loans:
        officer = l.loan_officer or "Unassigned"
        if officer not in by_officer:
            by_officer[officer] = {"loans": 0, "portfolio": 0.0, "npl": 0}
        by_officer[officer]["loans"] += 1
        by_officer[officer]["portfolio"] += l.loan_amount
        if l.loan_status == "npl":
            by_officer[officer]["npl"] += 1

    by_product: dict[str, dict] = {}
    for l in loans:
        product = l.product_type or "Other"
        if product not in by_product:
            by_product[product] = {"loans": 0, "portfolio": 0.0}
        by_product[product]["loans"] += 1
        by_product[product]["portfolio"] += l.loan_amount

    return {
        "total_loans": total_loans,
        "total_portfolio_kes": round(total_portfolio, 2),
        "total_outstanding_kes": round(total_outstanding, 2),
        "npl_count": npl_count,
        "npl_balance_kes": round(npl_balance, 2),
        "npl_rate_percent": round(npl_rate, 2),
        "arrears_30_59_days": len(arrears_30),
        "arrears_60_89_days": len(arrears_60),
        "arrears_90_plus_days": len(arrears_90),
        "written_off_count": len(written_off),
        "write_off_amount_kes": round(write_off_amount, 2),
        "by_loan_officer": by_officer,
        "by_product_type": by_product,
    }


def get_npl_trend(mfi_id: int, db: Session) -> list[dict]:
    """Return NPL rate per completed upload, ordered by upload date."""
    uploads = (
        db.query(Upload)
        .filter(Upload.mfi_id == mfi_id, Upload.status == "complete")
        .order_by(Upload.uploaded_at)
        .all()
    )
    trend = []
    for upload in uploads:
        loans = db.query(Loan).filter(Loan.upload_id == upload.id).all()
        if not loans:
            continue
        total_outstanding = sum(l.outstanding_balance for l in loans)
        npl_balance = sum(l.outstanding_balance for l in loans if l.loan_status == "npl")
        npl_rate = round((npl_balance / total_outstanding * 100) if total_outstanding > 0 else 0, 2)
        trend.append({
            "upload_id": upload.id,
            "filename": upload.filename,
            "date": upload.uploaded_at.strftime("%Y-%m-%d") if upload.uploaded_at else "N/A",
            "total_loans": len(loans),
            "npl_rate_percent": npl_rate,
            "npl_count": sum(1 for l in loans if l.loan_status == "npl"),
        })
    return trend
