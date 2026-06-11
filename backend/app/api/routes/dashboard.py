from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.mfi import MFI
from ...models.user import User
from ...services.portfolio_analytics import get_portfolio_summary, get_npl_trend
from ...core.deps import require_mfi_access

router = APIRouter(prefix="/mfis/{mfi_id}/dashboard", tags=["Dashboard"])


@router.get("/")
def get_dashboard(mfi_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    summary = get_portfolio_summary(mfi_id, db)
    return {"mfi": {"id": mfi.id, "name": mfi.name}, "portfolio": summary}


@router.get("/npl-trend")
def get_npl_trend_data(mfi_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    return get_npl_trend(mfi_id, db)
