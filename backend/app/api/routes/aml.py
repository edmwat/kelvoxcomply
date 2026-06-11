import shutil
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from fastapi.responses import Response, HTMLResponse
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.mfi import MFI
from ...models.upload import Upload
from ...models.transaction import Transaction
from ...models.user import User
from ...services.aml_monitor import ingest_transactions_csv, get_flagged_summary
from ...reports.str_report import generate_str_pdf, render_str_html
from ...config import settings
from ...core.deps import require_mfi_access
from datetime import date

router = APIRouter(prefix="/mfis/{mfi_id}/aml", tags=["AML"])


@router.post("/upload")
def upload_transactions(mfi_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files accepted")

    upload_dir = Path(settings.upload_dir) / str(mfi_id) / "transactions"
    upload_dir.mkdir(parents=True, exist_ok=True)
    file_path = upload_dir / file.filename

    with file_path.open("wb") as f:
        shutil.copyfileobj(file.file, f)

    upload = Upload(mfi_id=mfi_id, filename=file.filename, file_path=str(file_path), status="processing")
    db.add(upload)
    db.commit()
    db.refresh(upload)

    try:
        result = ingest_transactions_csv(str(file_path), mfi_id, upload.id, db)
        upload.status = "complete"
        upload.rows_imported = result["total"]
    except Exception as e:
        upload.status = "failed"
        upload.error_message = str(e)

    db.commit()
    db.refresh(upload)
    return {
        "upload_id": upload.id,
        "status": upload.status,
        "total_transactions": upload.rows_imported,
        "flagged": upload.rows_imported and result.get("flagged", 0),
        "error": upload.error_message,
    }


@router.get("/flagged")
def get_flagged(mfi_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    return get_flagged_summary(mfi_id, db)


@router.post("/flagged/{transaction_id}/mark-str")
def mark_str_generated(mfi_id: int, transaction_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    t = db.query(Transaction).filter(
        Transaction.id == transaction_id,
        Transaction.mfi_id == mfi_id,
    ).first()
    if not t:
        raise HTTPException(status_code=404, detail="Transaction not found")
    t.str_generated = True
    db.commit()
    return {"ok": True}


@router.get("/str/pdf")
def download_str_pdf(
    mfi_id: int,
    ids: Optional[str] = Query(None, description="Comma-separated transaction IDs; omit for all flagged"),
    db: Session = Depends(get_db),
    _auth: User = Depends(require_mfi_access),
):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    txn_ids = [int(i) for i in ids.split(",") if i.strip()] if ids else None
    try:
        pdf_bytes = generate_str_pdf(mfi_id, txn_ids, db)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    filename = f"STR_{mfi.cbk_license_number}_{date.today().isoformat()}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/str/preview", response_class=HTMLResponse)
def preview_str(
    mfi_id: int,
    ids: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _auth: User = Depends(require_mfi_access),
):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    txn_ids = [int(i) for i in ids.split(",") if i.strip()] if ids else None
    try:
        return render_str_html(mfi_id, txn_ids, db)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
