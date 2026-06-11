from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class UploadRead(BaseModel):
    id: int
    mfi_id: int
    filename: str
    status: str
    rows_imported: int
    error_message: Optional[str]
    uploaded_at: datetime

    class Config:
        from_attributes = True
