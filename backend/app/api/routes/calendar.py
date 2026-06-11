from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.mfi import MFI
from ...models.compliance_event import ComplianceEvent
from ...models.user import User
from ...services.compliance_calendar import seed_compliance_calendar, get_upcoming_events
from ...core.deps import require_mfi_access
from datetime import datetime

router = APIRouter(prefix="/mfis/{mfi_id}/calendar", tags=["Compliance Calendar"])


@router.post("/seed")
def seed_calendar(mfi_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    created = seed_compliance_calendar(mfi_id, db)
    return {"created": created}


@router.get("/upcoming")
def upcoming(mfi_id: int, days_ahead: int = 90, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    return get_upcoming_events(mfi_id, db, days_ahead)


@router.get("/all")
def all_events(mfi_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    events = db.query(ComplianceEvent).filter(ComplianceEvent.mfi_id == mfi_id).order_by(ComplianceEvent.due_date).all()
    return [
        {
            "id": e.id,
            "title": e.title,
            "due_date": str(e.due_date),
            "category": e.category,
            "is_completed": e.is_completed,
        }
        for e in events
    ]


@router.post("/{event_id}/complete")
def mark_complete(mfi_id: int, event_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    event = db.query(ComplianceEvent).filter(
        ComplianceEvent.id == event_id,
        ComplianceEvent.mfi_id == mfi_id,
    ).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    event.is_completed = True
    event.completed_at = datetime.utcnow()
    db.commit()
    return {"ok": True}
