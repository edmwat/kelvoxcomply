from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base


class MFI(Base):
    __tablename__ = "mfis"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    cbk_license_number = Column(String, unique=True, nullable=False)
    contact_email = Column(String)
    contact_phone = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    loans = relationship("Loan", back_populates="mfi")
    uploads = relationship("Upload", back_populates="mfi")
