from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from ..database import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    mfi_id = Column(Integer, ForeignKey("mfis.id"), nullable=False)
    upload_id = Column(Integer, ForeignKey("uploads.id"))

    transaction_id = Column(String, nullable=False)
    borrower_name = Column(String)
    borrower_id = Column(String)
    transaction_date = Column(Date)
    transaction_type = Column(String)   # deposit, withdrawal, repayment, disbursement
    amount = Column(Float, nullable=False)
    channel = Column(String)            # mpesa, cash, bank_transfer
    reference = Column(String)
    is_flagged = Column(Boolean, default=False)
    flag_reason = Column(String)
    str_generated = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    mfi = relationship("MFI")
