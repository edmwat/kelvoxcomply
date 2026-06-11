"""
Seeds a realistic demo MFI with loan book and transaction data.
Used for sales demos — one API call loads everything.
"""
from datetime import date, timedelta
from sqlalchemy.orm import Session
from ..models.mfi import MFI
from ..models.loan import Loan
from ..models.upload import Upload
from ..models.transaction import Transaction
from ..services.compliance_calendar import seed_compliance_calendar

DEMO_LICENSE = "CBK/MFI/DEMO/2024"


def _days_ago(n): return date.today() - timedelta(days=n)
def _days_ahead(n): return date.today() + timedelta(days=n)


DEMO_LOANS = [
    ("LN001", "Alice Wanjiku",      "32145678", 50000,  180, 245, 0,   "active",     "James Mwangi",  "Group Loan"),
    ("LN002", "Peter Kamau",        "32567890", 80000,  160, 220, 12,  "active",     "James Mwangi",  "Individual Loan"),
    ("LN003", "Mary Achieng",       "31234567", 30000,  300, 90,  95,  "npl",        "Grace Otieno",  "Group Loan"),
    ("LN004", "John Njoroge",       "30987654", 120000, 365, 60,  122, "npl",        "Grace Otieno",  "SME Loan"),
    ("LN005", "Faith Muthoni",      "33456789", 25000,  90,  270, 0,   "active",     "James Mwangi",  "Group Loan"),
    ("LN006", "Samuel Odhiambo",    "34567890", 60000,  420, 30,  200, "written_off","Grace Otieno",  "Individual Loan"),
    ("LN007", "Grace Wambua",       "35678901", 45000,  120, 245, 0,   "active",     "Ann Kariuki",   "Group Loan"),
    ("LN008", "David Mutua",        "36789012", 90000,  150, 215, 35,  "active",     "Ann Kariuki",   "SME Loan"),
    ("LN009", "Esther Atieno",      "37890123", 20000,  60,  300, 0,   "active",     "Ann Kariuki",   "Group Loan"),
    ("LN010", "Michael Gitonga",    "38901234", 150000, 400, 30,  182, "npl",        "James Mwangi",  "SME Loan"),
    ("LN011", "Rose Nyambura",      "39012345", 35000,  100, 260, 0,   "active",     "Ann Kariuki",   "Group Loan"),
    ("LN012", "Charles Omondi",     "40123456", 75000,  200, 160, 58,  "active",     "Grace Otieno",  "Individual Loan"),
    ("LN013", "Purity Wangui",      "41234567", 18000,  80,  280, 0,   "active",     "James Mwangi",  "Group Loan"),
    ("LN014", "Hassan Abdi",        "42345678", 200000, 500, 0,   95,  "npl",        "Grace Otieno",  "SME Loan"),
    ("LN015", "Josephine Adhiambo", "43456789", 40000,  130, 230, 0,   "active",     "Ann Kariuki",   "Group Loan"),
]

DEMO_TRANSACTIONS = [
    ("TXN001", "Alice Wanjiku",     "32145678", 5,  "repayment",    5000,    "mpesa",         "MP001"),
    ("TXN002", "Peter Kamau",       "32567890", 4,  "repayment",    8000,    "mpesa",         "MP002"),
    ("TXN003", "Unknown Client",    None,       3,  "deposit",      1200000, "cash",          "CSH001"),
    ("TXN004", "Mary Achieng",      "31234567", 3,  "repayment",    950000,  "bank_transfer", "BT001"),
    ("TXN005", "John Njoroge",      "30987654", 2,  "disbursement", 120000,  "bank_transfer", "BT002"),
    ("TXN006", "Faith Muthoni",     "33456789", 2,  "repayment",    3000,    "mpesa",         "MP003"),
    ("TXN007", "Rapid Trader Ltd",  "99000001", 1,  "deposit",      500000,  "cash",          "CSH002"),
    ("TXN008", "Rapid Trader Ltd",  "99000001", 1,  "withdrawal",   500000,  "cash",          "CSH003"),
    ("TXN009", "Rapid Trader Ltd",  "99000001", 1,  "deposit",      500000,  "cash",          "CSH004"),
    ("TXN010", "Grace Wambua",      "35678901", 6,  "repayment",    6000,    "mpesa",         "MP004"),
    ("TXN011", "David Mutua",       "36789012", 5,  "repayment",    15000,   "mpesa",         "MP005"),
    ("TXN012", "Hassan Abdi",       "42345678", 2,  "repayment",    900000,  "bank_transfer", "BT003"),
]


def seed_demo(db: Session) -> dict:
    existing = db.query(MFI).filter(MFI.cbk_license_number == DEMO_LICENSE).first()
    if existing:
        return {"status": "already_exists", "mfi_id": existing.id}

    mfi = MFI(
        name="Jijenge MFI Kenya Ltd",
        cbk_license_number=DEMO_LICENSE,
        contact_email="compliance@jijenge.co.ke",
        contact_phone="+254 20 000 0001",
    )
    db.add(mfi)
    db.flush()

    upload = Upload(mfi_id=mfi.id, filename="demo_loanbook.csv", file_path="demo", status="complete", rows_imported=len(DEMO_LOANS))
    db.add(upload)
    db.flush()

    for (loan_id, name, bid, amount, disb_days, due_days, arrears, status, officer, product) in DEMO_LOANS:
        outstanding = amount * 0.15 if status == "written_off" else amount * (0.1 + arrears / 500)
        outstanding = min(outstanding, amount)
        db.add(Loan(
            mfi_id=mfi.id, upload_id=upload.id,
            loan_id=loan_id, borrower_name=name, borrower_id=bid,
            loan_amount=float(amount),
            disbursement_date=_days_ago(disb_days),
            due_date=_days_ahead(due_days) if due_days > 0 else _days_ago(30),
            outstanding_balance=round(outstanding, 2),
            days_in_arrears=arrears,
            loan_status=status,
            loan_officer=officer,
            product_type=product,
        ))

    txn_upload = Upload(mfi_id=mfi.id, filename="demo_transactions.csv", file_path="demo", status="complete", rows_imported=len(DEMO_TRANSACTIONS))
    db.add(txn_upload)
    db.flush()

    from ..services.aml_monitor import AML_RULES, flag_transactions
    import pandas as pd

    rows = []
    for (tid, name, bid, days_ago, ttype, amount, channel, ref) in DEMO_TRANSACTIONS:
        rows.append({
            "transaction_id": tid, "borrower_name": name, "borrower_id": bid,
            "transaction_date": str(_days_ago(days_ago)), "transaction_type": ttype,
            "amount": amount, "channel": channel, "reference": ref,
        })
    df = pd.DataFrame(rows)
    df = flag_transactions(df)

    for _, row in df.iterrows():
        db.add(Transaction(
            mfi_id=mfi.id, upload_id=txn_upload.id,
            transaction_id=row["transaction_id"],
            borrower_name=row["borrower_name"],
            borrower_id=str(row["borrower_id"]) if row["borrower_id"] else None,
            transaction_date=pd.to_datetime(row["transaction_date"]).date(),
            transaction_type=row["transaction_type"],
            amount=float(row["amount"]),
            channel=row["channel"],
            reference=row["reference"],
            is_flagged=bool(row["is_flagged"]),
            flag_reason=str(row["flag_reason"]) if row["is_flagged"] else None,
        ))

    db.commit()
    seed_compliance_calendar(mfi.id, db)

    return {"status": "created", "mfi_id": mfi.id, "mfi_name": mfi.name}
