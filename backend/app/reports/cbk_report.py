import io
from datetime import date, datetime
from pathlib import Path
from jinja2 import Environment, FileSystemLoader
from sqlalchemy.orm import Session
from ..models.mfi import MFI
from ..models.loan import Loan
from ..models.upload import Upload

TEMPLATE_DIR = Path(__file__).parent / "templates"


def _kes(value: float) -> str:
    return f"{value:,.0f}"


def _cbk_class(days: int, status: str) -> str:
    if status == "written_off":
        return "Write-off"
    if days >= 180:
        return "Loss"
    if days >= 90:
        return "Doubtful"
    if days >= 60:
        return "Substandard"
    if days >= 30:
        return "Watch"
    return "Performing"


def _provision_rate(days: int, status: str) -> float:
    if status == "written_off" or days >= 180:
        return 1.0
    if days >= 90:
        return 0.5
    if days >= 60:
        return 0.2
    if days >= 30:
        return 0.05
    return 0.01


def build_context(mfi_id: int, db: Session) -> dict:
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    loans = db.query(Loan).filter(Loan.mfi_id == mfi_id).all()
    latest_upload = (
        db.query(Upload)
        .filter(Upload.mfi_id == mfi_id, Upload.status == "complete")
        .order_by(Upload.uploaded_at.desc())
        .first()
    )

    total_outstanding = sum(l.outstanding_balance for l in loans)
    total_portfolio = sum(l.loan_amount for l in loans)

    def band(loans, lo, hi=None):
        if hi is None:
            return [l for l in loans if l.days_in_arrears >= lo and l.loan_status not in ("written_off",)]
        return [l for l in loans if lo <= l.days_in_arrears < hi and l.loan_status not in ("written_off",)]

    current  = band(loans, 0, 30)
    arr30    = band(loans, 30, 60)
    arr60    = band(loans, 60, 90)
    arr90    = band(loans, 90, 180)
    arr180   = band(loans, 180)
    written_off = [l for l in loans if l.loan_status == "written_off"]

    npl_loans_raw = [l for l in loans if l.loan_status in ("npl", "written_off") or l.days_in_arrears >= 90]

    def bal(lst): return sum(l.outstanding_balance for l in lst)
    def pct(val): return round(val / total_outstanding * 100, 1) if total_outstanding else 0

    npl_count = len(npl_loans_raw)
    npl_balance = bal(npl_loans_raw)
    npl_rate = round(npl_balance / total_outstanding * 100, 2) if total_outstanding else 0

    provision_required = sum(
        l.outstanding_balance * _provision_rate(l.days_in_arrears, l.loan_status)
        for l in loans
    )

    # Officer rows
    officer_map: dict[str, dict] = {}
    for l in loans:
        o = l.loan_officer or "Unassigned"
        if o not in officer_map:
            officer_map[o] = {"loans": 0, "portfolio": 0.0, "npl": 0}
        officer_map[o]["loans"] += 1
        officer_map[o]["portfolio"] += l.loan_amount
        if l.loan_status == "npl" or l.days_in_arrears >= 90:
            officer_map[o]["npl"] += 1

    officer_rows = []
    for name, s in officer_map.items():
        npl_r = round(s["npl"] / s["loans"] * 100, 1) if s["loans"] else 0
        officer_rows.append({
            "name": name,
            "loans": s["loans"],
            "portfolio": s["portfolio"],
            "npl": s["npl"],
            "npl_rate": npl_r,
        })
    officer_rows.sort(key=lambda x: -x["npl_rate"])

    # Product rows
    product_map: dict[str, dict] = {}
    for l in loans:
        p = l.product_type or "Other"
        if p not in product_map:
            product_map[p] = {"loans": 0, "portfolio": 0.0}
        product_map[p]["loans"] += 1
        product_map[p]["portfolio"] += l.loan_amount

    product_rows = [
        {
            "name": name,
            "loans": s["loans"],
            "portfolio": s["portfolio"],
            "pct": round(s["portfolio"] / total_portfolio * 100, 1) if total_portfolio else 0,
        }
        for name, s in product_map.items()
    ]

    # Enrich NPL rows with CBK classification
    npl_loans_ctx = []
    for l in npl_loans_raw:
        npl_loans_ctx.append({
            "loan_id": l.loan_id,
            "borrower_name": l.borrower_name,
            "borrower_id": l.borrower_id,
            "loan_amount": l.loan_amount,
            "outstanding_balance": l.outstanding_balance,
            "days_in_arrears": l.days_in_arrears,
            "loan_status": l.loan_status,
            "cbk_classification": _cbk_class(l.days_in_arrears, l.loan_status),
            "loan_officer": l.loan_officer,
            "product_type": l.product_type,
        })

    today = date.today()

    return {
        "mfi_name": mfi.name,
        "cbk_license": mfi.cbk_license_number,
        "contact_email": mfi.contact_email or "—",
        "report_date": today.strftime("%d %B %Y"),
        "period_label": today.strftime("%B %Y"),
        "generated_at": datetime.now().strftime("%d %b %Y %H:%M"),
        "upload_date": latest_upload.uploaded_at.strftime("%d %b %Y") if latest_upload else "—",
        "total_officers": len(officer_map),
        "total_loans": len(loans),
        "total_portfolio_fmt": _kes(total_portfolio),
        "total_outstanding_fmt": _kes(total_outstanding),
        "npl_rate": npl_rate,
        "npl_count": npl_count,
        "npl_balance_fmt": _kes(npl_balance),
        "arrears_90": len(arr90) + len(arr180),
        "written_off": len(written_off),
        "write_off_amount_fmt": _kes(sum(l.loan_amount for l in written_off)),
        "provision_required_fmt": _kes(provision_required),
        # Ageing bands
        "current_count": len(current),
        "current_balance_fmt": _kes(bal(current)),
        "current_pct": pct(bal(current)),
        "arr30_count": len(arr30),
        "arr30_balance_fmt": _kes(bal(arr30)),
        "arr30_pct": pct(bal(arr30)),
        "arr60_count": len(arr60),
        "arr60_balance_fmt": _kes(bal(arr60)),
        "arr60_pct": pct(bal(arr60)),
        "arr90_count": len(arr90),
        "arr90_balance_fmt": _kes(bal(arr90)),
        "arr90_pct": pct(bal(arr90)),
        "arr180_count": len(arr180),
        "arr180_balance_fmt": _kes(bal(arr180)),
        "arr180_pct": pct(bal(arr180)),
        # Detail sections
        "npl_loans": npl_loans_ctx,
        "npl_principal_total": sum(l["loan_amount"] for l in npl_loans_ctx),
        "npl_balance_total": sum(l["outstanding_balance"] for l in npl_loans_ctx),
        "officer_rows": officer_rows,
        "product_rows": product_rows,
    }


def render_html(mfi_id: int, db: Session) -> str:
    env = Environment(loader=FileSystemLoader(str(TEMPLATE_DIR)))
    template = env.get_template("cbk_report.html")
    ctx = build_context(mfi_id, db)
    return template.render(**ctx)


def generate_pdf(mfi_id: int, db: Session) -> bytes:
    from xhtml2pdf import pisa

    html = render_html(mfi_id, db)
    buf = io.BytesIO()
    result = pisa.CreatePDF(html, dest=buf)
    if result.err:
        raise RuntimeError(f"PDF generation failed with {result.err} errors")
    return buf.getvalue()
