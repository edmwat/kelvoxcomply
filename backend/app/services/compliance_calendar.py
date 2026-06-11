"""
Generates the CBK compliance calendar for an MFI.
Covers: monthly CBK returns, quarterly prudential returns, annual AML report, STR 48-hour window.
"""
from datetime import date, timedelta
from dateutil.relativedelta import relativedelta
from sqlalchemy.orm import Session
from ..models.compliance_event import ComplianceEvent
from ..models.mfi import MFI


CBK_DEADLINES = [
    # (title, description, category, day_of_month or offset_days, frequency)
    {
        "title": "Monthly Portfolio Return to CBK",
        "description": "Submit monthly loan portfolio performance data to CBK via the supervisor portal. Include NPL schedule, arrears ageing, and loan officer summary.",
        "category": "cbk_return",
        "day_of_month": 15,
        "frequency": "monthly",
    },
    {
        "title": "Quarterly Prudential Return",
        "description": "Submit full prudential return including capital adequacy, liquidity ratio, and large exposures report.",
        "category": "prudential",
        "day_of_month": 30,
        "frequency": "quarterly",
    },
    {
        "title": "Annual AML/CFT Compliance Report",
        "description": "Submit annual Anti-Money Laundering and Combating the Financing of Terrorism report to FRC and CBK.",
        "category": "aml",
        "day_of_month": 31,
        "frequency": "annual",
    },
]


def seed_compliance_calendar(mfi_id: int, db: Session, months_ahead: int = 12):
    """Create compliance events for the next N months for a given MFI."""
    today = date.today()
    existing_titles = {e.title for e in db.query(ComplianceEvent).filter(ComplianceEvent.mfi_id == mfi_id).all()}

    events = []
    for defn in CBK_DEADLINES:
        if defn["frequency"] == "monthly":
            for i in range(months_ahead):
                d = today.replace(day=1) + relativedelta(months=i)
                due = d.replace(day=min(defn["day_of_month"], 28))
                title = f"{defn['title']} — {due.strftime('%B %Y')}"
                if title not in existing_titles:
                    events.append(ComplianceEvent(
                        mfi_id=mfi_id, title=title,
                        description=defn["description"],
                        due_date=due, category=defn["category"],
                    ))
        elif defn["frequency"] == "quarterly":
            for quarter_start_month in [1, 4, 7, 10]:
                d = today.replace(month=quarter_start_month, day=1)
                if d < today.replace(day=1):
                    d = d.replace(year=d.year + 1)
                due = (d + relativedelta(months=3) - timedelta(days=1))
                due = due.replace(day=min(defn["day_of_month"], due.day))
                title = f"{defn['title']} — Q{(quarter_start_month // 3) + 1} {d.year}"
                if title not in existing_titles:
                    events.append(ComplianceEvent(
                        mfi_id=mfi_id, title=title,
                        description=defn["description"],
                        due_date=due, category=defn["category"],
                    ))
        elif defn["frequency"] == "annual":
            year = today.year
            due = date(year, 12, 31)
            if due < today:
                due = date(year + 1, 12, 31)
            title = f"{defn['title']} — {due.year}"
            if title not in existing_titles:
                events.append(ComplianceEvent(
                    mfi_id=mfi_id, title=title,
                    description=defn["description"],
                    due_date=due, category=defn["category"],
                ))

    if events:
        db.bulk_save_objects(events)
        db.commit()
    return len(events)


def get_upcoming_events(mfi_id: int, db: Session, days_ahead: int = 90) -> list[dict]:
    today = date.today()
    cutoff = today + timedelta(days=days_ahead)
    events = (
        db.query(ComplianceEvent)
        .filter(
            ComplianceEvent.mfi_id == mfi_id,
            ComplianceEvent.due_date >= today,
            ComplianceEvent.due_date <= cutoff,
            ComplianceEvent.is_completed == False,
        )
        .order_by(ComplianceEvent.due_date)
        .all()
    )
    return [
        {
            "id": e.id,
            "title": e.title,
            "description": e.description,
            "due_date": str(e.due_date),
            "days_until_due": (e.due_date - today).days,
            "category": e.category,
            "is_completed": e.is_completed,
            "urgency": "critical" if (e.due_date - today).days <= 3
                       else "warning" if (e.due_date - today).days <= 7
                       else "normal",
        }
        for e in events
    ]
