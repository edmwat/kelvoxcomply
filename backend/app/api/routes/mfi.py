from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.mfi import MFI
from ...models.user import User
from ...schemas.mfi import MFICreate, MFIRead
from ...core.deps import get_current_user, get_current_admin

router = APIRouter(prefix="/mfis", tags=["MFIs"])


@router.post("/", response_model=MFIRead, status_code=201)
def create_mfi(data: MFICreate, db: Session = Depends(get_db), _admin: User = Depends(get_current_admin)):
    existing = db.query(MFI).filter(MFI.cbk_license_number == data.cbk_license_number).first()
    if existing:
        raise HTTPException(status_code=400, detail="CBK license number already registered")
    mfi = MFI(**data.model_dump())
    db.add(mfi)
    db.commit()
    db.refresh(mfi)
    return mfi


@router.get("/", response_model=list[MFIRead])
def list_mfis(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role == "admin":
        return db.query(MFI).all()
    if current_user.mfi_id:
        return db.query(MFI).filter(MFI.id == current_user.mfi_id).all()
    return []


@router.get("/{mfi_id}", response_model=MFIRead)
def get_mfi(mfi_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role != "admin" and current_user.mfi_id != mfi_id:
        raise HTTPException(status_code=403, detail="Access denied")
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    return mfi
