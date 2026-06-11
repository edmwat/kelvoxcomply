from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base


class Upload(Base):
    __tablename__ = "uploads"

    id = Column(Integer, primary_key=True, index=True)
    mfi_id = Column(Integer, ForeignKey("mfis.id"), nullable=False)
    filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    status = Column(String, default="pending")  # pending, processing, complete, failed
    rows_imported = Column(Integer, default=0)
    error_message = Column(String)
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())

    mfi = relationship("MFI", back_populates="uploads")
    loans = relationship("Loan", back_populates="upload")
