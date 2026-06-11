import shutil
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from ...database import get_db
from ...models.mfi import MFI
from ...models.upload import Upload
from ...models.user import User
from ...schemas.upload import UploadRead
from ...services.csv_ingestion import ingest_csv, validate_csv
from ...config import settings
from ...core.deps import require_mfi_access

router = APIRouter(prefix="/mfis/{mfi_id}/uploads", tags=["Uploads"])


@router.post("/validate")
def validate_upload(mfi_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    """Parse the CSV and return a preview + validation report without saving anything."""
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are accepted")

    contents = file.file.read().decode("utf-8", errors="replace")
    return validate_csv(contents)


@router.post("/", response_model=UploadRead, status_code=201)
def upload_csv(mfi_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    mfi = db.query(MFI).filter(MFI.id == mfi_id).first()
    if not mfi:
        raise HTTPException(status_code=404, detail="MFI not found")
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are accepted")

    upload_dir = Path(settings.upload_dir) / str(mfi_id)
    upload_dir.mkdir(parents=True, exist_ok=True)
    file_path = upload_dir / file.filename

    with file_path.open("wb") as f:
        shutil.copyfileobj(file.file, f)

    upload = Upload(mfi_id=mfi_id, filename=file.filename, file_path=str(file_path), status="processing")
    db.add(upload)
    db.commit()
    db.refresh(upload)

    try:
        rows = ingest_csv(str(file_path), mfi_id, upload.id, db)
        upload.status = "complete"
        upload.rows_imported = rows
    except Exception as e:
        upload.status = "failed"
        upload.error_message = str(e)

    db.commit()
    db.refresh(upload)
    return upload


@router.get("/", response_model=list[UploadRead])
def list_uploads(mfi_id: int, db: Session = Depends(get_db), _auth: User = Depends(require_mfi_access)):
    return db.query(Upload).filter(Upload.mfi_id == mfi_id).all()
