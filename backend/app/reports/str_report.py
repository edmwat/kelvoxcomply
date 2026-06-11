import io
import uuid
from datetime import date, datetime, timedelta
from pathlib import Path
from jinja2 import Environment, FileSystemLoader
from sqlalchemy.orm import Session
from ..models.mfi import MFI
from ..models.transaction import Transaction

TEMPLATE_DIR = Path(__file__).parent / "templates"

FLAG_CATEGORY_MAP = {
    "Large cash transaction": "Large Cash Transaction (mandatory FRC report ≥ KES 1,000,000)",
    "Possible structuring":   "Possible Structuring (transactions below KES 1,000,000 threshold)",
    "Round-number":           "Round-Number Transaction (possible layering)",
    "Rapid transaction":      "Rapid Transaction Movement (3+ transactions same borrower, same day)",
    "unusual repayment":      "Unusual Repayment Exceeding Original Loan Balance",
}


def _categorise(flag_reason: str) -> list[str]:
    cats = []
    for key, label in FLAG_CATEGORY_MAP.items():
        if key.lower() in flag_reason.lower():
            cats.append(label)
    return cats or [flag_reason]


def build_str_context(mfi_id: int, transaction_ids: list[int] | None, db: Session) -> dict:
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()

    query = db.query(Transaction).filter(
        Transaction.mfi_id == mfi_id,
        Transaction.is_flagged == True,
    )
    if transaction_ids:
        query = query.filter(Transaction.id.in_(transaction_ids))

    transactions = query.order_by(Transaction.transaction_date).all()

    if not transactions:
        raise ValueError("No flagged transactions found for this STR")

    today = date.today()
    str_ref = f"STR-{mfi.cbk_license_number}-{today.strftime('%Y%m%d')}-{str(uuid.uuid4())[:6].upper()}"

    # Category summary
    cat_map: dict[str, dict] = {}
    for t in transactions:
        for cat in _categorise(t.flag_reason or ""):
            if cat not in cat_map:
                cat_map[cat] = {"count": 0, "amount": 0.0}
            cat_map[cat]["count"] += 1
            cat_map[cat]["amount"] += t.amount

    flag_categories = [{"label": k, "count": v["count"], "amount": v["amount"]} for k, v in cat_map.items()]

    # Subject profiles
    subject_map: dict[str, dict] = {}
    for t in transactions:
        key = t.borrower_id or t.borrower_name or "Unknown"
        if key not in subject_map:
            subject_map[key] = {
                "name": t.borrower_name or "Unknown",
                "id": t.borrower_id,
                "count": 0,
                "amount": 0.0,
                "reason_set": set(),
            }
        subject_map[key]["count"] += 1
        subject_map[key]["amount"] += t.amount
        for cat in _categorise(t.flag_reason or ""):
            subject_map[key]["reason_set"].add(cat)

    subjects = [
        {
            "name": v["name"],
            "id": v["id"],
            "count": v["count"],
            "amount": v["amount"],
            "reasons": "; ".join(sorted(v["reason_set"])),
        }
        for v in subject_map.values()
    ]
    subjects.sort(key=lambda x: -x["amount"])

    reasons_all = " ".join(t.flag_reason or "" for t in transactions).lower()

    txn_list = [
        {
            "transaction_id": t.transaction_id,
            "borrower_name": t.borrower_name,
            "borrower_id": t.borrower_id,
            "date": str(t.transaction_date) if t.transaction_date else "—",
            "type": t.transaction_type or "—",
            "amount": t.amount,
            "channel": t.channel or "—",
            "flag_reason": t.flag_reason or "—",
        }
        for t in transactions
    ]

    earliest = min((t.transaction_date for t in transactions if t.transaction_date), default=today)

    return {
        "str_reference": str_ref,
        "mfi_name": mfi.name,
        "cbk_license": mfi.cbk_license_number,
        "contact_email": mfi.contact_email or "—",
        "report_date": today.strftime("%d %B %Y"),
        "generated_at": datetime.now().strftime("%d %b %Y %H:%M"),
        "detection_date": today.strftime("%d %B %Y"),
        "deadline_date": (today + timedelta(hours=48)).strftime("%d %B %Y %H:%M"),
        "total_flagged": len(transactions),
        "total_amount": sum(t.amount for t in transactions),
        "flag_categories": flag_categories,
        "transactions": txn_list,
        "subjects": subjects,
        "has_large_cash": "large cash" in reasons_all,
        "has_structuring": "structuring" in reasons_all,
        "has_rapid_movement": "rapid" in reasons_all,
    }


def render_str_html(mfi_id: int, transaction_ids: list[int] | None, db: Session) -> str:
    env = Environment(loader=FileSystemLoader(str(TEMPLATE_DIR)))
    template = env.get_template("str_report.html")
    ctx = build_str_context(mfi_id, transaction_ids, db)
    return template.render(**ctx)


def generate_str_pdf(mfi_id: int, transaction_ids: list[int] | None, db: Session) -> bytes:
    from xhtml2pdf import pisa
    html = render_str_html(mfi_id, transaction_ids, db)
    buf = io.BytesIO()
    result = pisa.CreatePDF(html, dest=buf)
    if result.err:
        raise RuntimeError(f"STR PDF generation failed with {result.err} errors")
    return buf.getvalue()
