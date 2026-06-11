from sqlalchemy import Column, Integer, String, Float, Date, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base


class Loan(Base):
    __tablename__ = "loans"

    id = Column(Integer, primary_key=True, index=True)
    mfi_id = Column(Integer, ForeignKey("mfis.id"), nullable=False)
    upload_id = Column(Integer, ForeignKey("uploads.id"), nullable=False)

    loan_id = Column(String, nullable=False)
    borrower_name = Column(String, nullable=False)
    borrower_id = Column(String)
    loan_amount = Column(Float, nullable=False)
    disbursement_date = Column(Date)
    due_date = Column(Date)
    outstanding_balance = Column(Float, default=0.0)
    days_in_arrears = Column(Integer, default=0)
    loan_status = Column(String, default="active")  # active, npl, written_off, closed
    loan_officer = Column(String)
    product_type = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    mfi = relationship("MFI", back_populates="loans")
    upload = relationship("Upload", back_populates="loans")
