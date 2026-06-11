from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class MFICreate(BaseModel):
    name: str
    cbk_license_number: str
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None


class MFIRead(MFICreate):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True
