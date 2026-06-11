from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ...database import get_db
from ...services.demo_seeder import seed_demo

router = APIRouter(prefix="/demo", tags=["Demo"])


@router.post("/seed")
def seed_demo_data(db: Session = Depends(get_db)):
    """One-click demo seed — no auth required so prospects can try without signing up."""
    result = seed_demo(db)
    return result
