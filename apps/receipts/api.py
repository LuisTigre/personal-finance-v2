import json
import shutil
import uuid
import os
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from db import (
    activate_category,
    activate_subcategory,
    add_category,
    add_subcategory,
    create_job_scoped,
    deactivate_category,
    deactivate_subcategory,
    delete_category,
    delete_subcategory,
    get_job,
    get_products_for_job,
    init_db,
    list_categories,
    list_jobs,
    list_subcategories,
    rename_category,
    rename_subcategory,
    replace_products,
    purge_expired_jobs,
    requeue_job,
    delete_job,
)
from receipt_core import get_category_and_subcategory

BASE_DIR = Path(__file__).parent
RECEIPT_IMAGES_DIR = BASE_DIR / "receipt_images"


class ReceiptJobResponse(BaseModel):
    receipt_id: int
    status: str


class ReceiptStatusResponse(BaseModel):
    id: int
    image_filename: str
    status: str
    retailer: Optional[str] = None
    receipt_date: Optional[str] = None
    total_paid: Optional[float] = None
    result_path: Optional[str] = None
    error_message: Optional[str] = None
    created_at: Optional[str] = None


class ProductResponse(BaseModel):
    product_pl: Optional[str] = None
    product_en: Optional[str] = None
    quantity: Optional[float] = None
    unit_price: Optional[float] = None
    total: Optional[float] = None
    discount: Optional[float] = None
    final_total: Optional[float] = None
    category: Optional[str] = None
    subcategory: Optional[str] = None
    category_confidence: Optional[int] = None
    category_reason: Optional[str] = None
    category_alt: Optional[str] = None
    subcategory_alt: Optional[str] = None
    category_emoji: Optional[str] = None
    category_color: Optional[str] = None
    category_alt_emoji: Optional[str] = None
    category_alt_color: Optional[str] = None
    subcategory_emoji: Optional[str] = None
    subcategory_alt_emoji: Optional[str] = None


class NameRequest(BaseModel):
    name: str


class CategoryResponse(BaseModel):
    id: int
    name: str
    is_active: bool


class SubcategoryResponse(BaseModel):
    id: int
    name: str
    is_active: bool


class RecategorizeReceiptResponse(BaseModel):
    receipt_id: int
    updated_items: int
    status: str


class ManualItemRecategorizeRequest(BaseModel):
    item_name: str
    category: str
    subcategory: Optional[str] = None


class ManualItemRecategorizeResponse(BaseModel):
    receipt_id: int
    item_name: str
    updated_items: int
    category: str
    subcategory: Optional[str] = None
    status: str


app = FastAPI(title="Receipt AI API", version="1.0.0")
RECEIPT_RETENTION_DAYS = int(os.environ.get("RECEIPTS_RETENTION_DAYS", "30"))


def _load_cors_origins() -> List[str]:
    configured = os.environ.get("RECEIPTS_CORS_ORIGINS", "").strip()
    if not configured:
        return []
    return [origin.strip() for origin in configured.split(",") if origin.strip()]


cors_origins = _load_cors_origins()
if cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )


@app.on_event("startup")
def startup_event():
    RECEIPT_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    init_db()
    purge_expired_jobs(RECEIPT_RETENTION_DAYS)


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/ready")
def readiness_check():
    return {"status": "ready"}


@app.post("/receipts", response_model=ReceiptJobResponse)
def submit_receipt(
    file: UploadFile = File(...),
    taxonomy: Optional[str] = Form(default=None),
    environment_id: Optional[str] = Form(default=None),
):
    purge_expired_jobs(RECEIPT_RETENTION_DAYS)
    parsed_taxonomy = []
    if taxonomy:
        try:
            decoded = json.loads(taxonomy)
        except json.JSONDecodeError as error:
            raise HTTPException(status_code=400, detail="taxonomy must be valid JSON") from error

        if not isinstance(decoded, list):
            raise HTTPException(status_code=400, detail="taxonomy must be a JSON array")
        parsed_taxonomy = decoded

    suffix = Path(file.filename or "receipt.jpg").suffix or ".jpg"
    unique_name = f"{uuid.uuid4().hex}{suffix}"
    destination = RECEIPT_IMAGES_DIR / unique_name

    with destination.open("wb") as output_file:
        shutil.copyfileobj(file.file, output_file)

    job_id = create_job_scoped(
        image_filename=file.filename or unique_name,
        image_path=str(destination),
        environment_id=environment_id,
        taxonomy=parsed_taxonomy,
    )
    return ReceiptJobResponse(receipt_id=job_id, status="queued")


@app.get("/receipts", response_model=List[ReceiptStatusResponse])
def get_receipts(
    status: Optional[str] = Query(default=None),
    environment_id: Optional[str] = Query(default=None),
):
    purge_expired_jobs(RECEIPT_RETENTION_DAYS)
    rows = list_jobs(status=status, environment_id=environment_id)
    return [
        ReceiptStatusResponse(
            id=row["id"],
            image_filename=row["image_filename"],
            status=row["status"],
            retailer=row["retailer"],
            receipt_date=row["receipt_date"],
            total_paid=row["total_paid"],
            result_path=row["result_path"],
            error_message=row["error_message"],
            created_at=row["created_at"],
        )
        for row in rows
    ]


@app.get("/receipts/{receipt_id}", response_model=ReceiptStatusResponse)
def get_receipt(receipt_id: int, environment_id: Optional[str] = Query(default=None)):
    purge_expired_jobs(RECEIPT_RETENTION_DAYS)
    row = get_job(receipt_id, environment_id=environment_id)
    if not row:
        raise HTTPException(status_code=404, detail="Receipt not found")

    return ReceiptStatusResponse(
        id=row["id"],
        image_filename=row["image_filename"],
        status=row["status"],
        retailer=row["retailer"],
        receipt_date=row["receipt_date"],
        total_paid=row["total_paid"],
        result_path=row["result_path"],
        error_message=row["error_message"],
        created_at=row["created_at"],
    )


@app.get("/receipts/{receipt_id}/file")
def get_receipt_file(receipt_id: int, environment_id: Optional[str] = Query(default=None)):
    purge_expired_jobs(RECEIPT_RETENTION_DAYS)
    row = get_job(receipt_id, environment_id=environment_id)
    if not row:
        raise HTTPException(status_code=404, detail="Receipt not found")

    row_keys = row.keys()
    image_path = row["image_path"] if "image_path" in row_keys else None
    if not image_path:
        raise HTTPException(status_code=404, detail="Receipt image path missing")

    file_path = Path(image_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Receipt file not found")

    filename = (row["image_filename"] if "image_filename" in row_keys else None) or file_path.name
    return FileResponse(path=file_path, filename=filename)


@app.post("/receipts/{receipt_id}/retry", response_model=ReceiptJobResponse)
def retry_receipt(receipt_id: int, environment_id: Optional[str] = Query(default=None)):
    purge_expired_jobs(RECEIPT_RETENTION_DAYS)
    row = get_job(receipt_id, environment_id=environment_id)
    if not row:
        raise HTTPException(status_code=404, detail="Receipt not found")

    if row["status"] != "error":
        raise HTTPException(
            status_code=409,
            detail=f"Only receipts in 'error' state can be retried (current status: {row['status']})",
        )

    if not requeue_job(receipt_id, environment_id=environment_id):
        raise HTTPException(status_code=409, detail="Receipt could not be requeued")

    return ReceiptJobResponse(receipt_id=receipt_id, status="queued")


@app.delete("/receipts/{receipt_id}", status_code=204)
def delete_receipt(receipt_id: int, environment_id: Optional[str] = Query(default=None)):
    purge_expired_jobs(RECEIPT_RETENTION_DAYS)
    if not delete_job(receipt_id, environment_id=environment_id):
        raise HTTPException(status_code=404, detail="Receipt not found")
    return None


@app.get("/receipts/{receipt_id}/items", response_model=List[ProductResponse])
def get_receipt_items(receipt_id: int, environment_id: Optional[str] = Query(default=None)):
    purge_expired_jobs(RECEIPT_RETENTION_DAYS)
    row = get_job(receipt_id, environment_id=environment_id)
    if not row:
        raise HTTPException(status_code=404, detail="Receipt not found")

    products = get_products_for_job(receipt_id)
    return [
        ProductResponse(
            product_pl=product["product_pl"],
            product_en=product["product_en"],
            quantity=product["quantity"],
            unit_price=product["unit_price"],
            total=product["total"],
            discount=product["discount"],
            final_total=product["final_total"],
            category=product["category"],
            subcategory=product["subcategory"],
            category_confidence=product["category_confidence"],
            category_reason=product["category_reason"],
            category_alt=product["category_alt"],
            subcategory_alt=product["subcategory_alt"],
            category_emoji=product["category_emoji"],
            category_color=product["category_color"],
            category_alt_emoji=product["category_alt_emoji"],
            category_alt_color=product["category_alt_color"],
            subcategory_emoji=product["subcategory_emoji"],
            subcategory_alt_emoji=product["subcategory_alt_emoji"],
        )
        for product in products
    ]


@app.post("/receipts/{receipt_id}/recategorize", response_model=RecategorizeReceiptResponse)
def recategorize_receipt(receipt_id: int):
    row = get_job(receipt_id)
    if not row:
        raise HTTPException(status_code=404, detail="Receipt not found")

    products = get_products_for_job(receipt_id)
    if not products:
        raise HTTPException(status_code=400, detail="Receipt has no items to recategorize")

    updated_items = []
    for product in products:
        product_pl = (product["product_pl"] or "").strip()
        product_en = (product["product_en"] or "").strip()
        category, subcategory, confidence, reason = get_category_and_subcategory(product_pl, product_en)

        updated_items.append(
            {
                "product_pl": product["product_pl"],
                "product_en": product["product_en"],
                "quantity": product["quantity"],
                "unit_price": product["unit_price"],
                "total": product["total"],
                "discount": product["discount"],
                "final_total": product["final_total"],
                "category": category,
                "subcategory": subcategory,
                "category_confidence": confidence,
                "category_reason": reason,
            }
        )

    replace_products(receipt_id, updated_items)

    return RecategorizeReceiptResponse(
        receipt_id=receipt_id,
        updated_items=len(updated_items),
        status="recategorized",
    )


@app.post(
    "/receipts/{receipt_id}/items/recategorize",
    response_model=ManualItemRecategorizeResponse,
)
def recategorize_receipt_item(receipt_id: int, request: ManualItemRecategorizeRequest):
    row = get_job(receipt_id)
    if not row:
        raise HTTPException(status_code=404, detail="Receipt not found")

    item_name = (request.item_name or "").strip()
    category = (request.category or "").strip()
    subcategory = (request.subcategory or "").strip() or None

    if not item_name:
        raise HTTPException(status_code=400, detail="item_name is required")
    if not category:
        raise HTTPException(status_code=400, detail="category is required")

    available_categories = {entry["name"] for entry in list_categories()}
    if category not in available_categories:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid category '{category}'. Use GET /categories.",
        )

    if subcategory:
        available_subcategories = {entry["name"] for entry in list_subcategories(category)}
        if subcategory not in available_subcategories:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid subcategory '{subcategory}'. Use GET /categories/{category}/subcategories.",
            )

    products = get_products_for_job(receipt_id)
    if not products:
        raise HTTPException(status_code=400, detail="Receipt has no items")

    updated_items = []
    updated_count = 0
    target_name = item_name.lower()

    for product in products:
        product_pl = (product["product_pl"] or "").strip()
        product_en = (product["product_en"] or "").strip()

        if product_pl.lower() == target_name or product_en.lower() == target_name:
            current_category = category
            current_subcategory = subcategory
            updated_count += 1
        else:
            current_category = product["category"]
            current_subcategory = product["subcategory"]

        updated_items.append(
            {
                "product_pl": product["product_pl"],
                "product_en": product["product_en"],
                "quantity": product["quantity"],
                "unit_price": product["unit_price"],
                "total": product["total"],
                "discount": product["discount"],
                "final_total": product["final_total"],
                "category": current_category,
                "subcategory": current_subcategory,
            }
        )

    if updated_count == 0:
        raise HTTPException(
            status_code=404,
            detail=f"No item named '{item_name}' found in this receipt",
        )

    replace_products(receipt_id, updated_items)

    return ManualItemRecategorizeResponse(
        receipt_id=receipt_id,
        item_name=item_name,
        updated_items=updated_count,
        category=category,
        subcategory=subcategory,
        status="manually_recategorized",
    )

@app.get("/categories", response_model=List[CategoryResponse])
def get_categories(include_inactive: bool = Query(default=False)):
    rows = list_categories(include_inactive=include_inactive)
    return [
        CategoryResponse(
            id=row["id"],
            name=row["name"],
            is_active=bool(row["is_active"]),
        )
        for row in rows
    ]


@app.post("/categories", response_model=CategoryResponse, status_code=201)
def create_category(request: NameRequest):
    try:
        row = add_category(request.name)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error

    return CategoryResponse(
        id=row["id"],
        name=row["name"],
        is_active=bool(row["is_active"]),
    )


@app.put("/categories/{category_name}", response_model=CategoryResponse)
def update_category(category_name: str, request: NameRequest):
    try:
        row = rename_category(category_name, request.name)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error

    return CategoryResponse(
        id=row["id"],
        name=row["name"],
        is_active=bool(row["is_active"]),
    )


@app.patch("/categories/{category_name}/deactivate", response_model=CategoryResponse)
def deactivate_category_endpoint(category_name: str):
    try:
        row = deactivate_category(category_name)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error

    return CategoryResponse(
        id=row["id"],
        name=row["name"],
        is_active=bool(row["is_active"]),
    )


@app.patch("/categories/{category_name}/activate", response_model=CategoryResponse)
def activate_category_endpoint(category_name: str):
    try:
        row = activate_category(category_name)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error

    return CategoryResponse(
        id=row["id"],
        name=row["name"],
        is_active=bool(row["is_active"]),
    )


@app.delete("/categories/{category_name}")
def remove_category(category_name: str):
    try:
        delete_category(category_name)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error

    return {"deleted": category_name}


@app.get("/categories/{category_name}/subcategories", response_model=List[SubcategoryResponse])
def get_subcategories(category_name: str, include_inactive: bool = Query(default=False)):
    rows = list_subcategories(category_name, include_inactive=include_inactive)
    return [
        SubcategoryResponse(
            id=row["id"],
            name=row["name"],
            is_active=bool(row["is_active"]),
        )
        for row in rows
    ]


@app.post("/categories/{category_name}/subcategories", response_model=SubcategoryResponse, status_code=201)
def create_subcategory(category_name: str, request: NameRequest):
    try:
        row = add_subcategory(category_name, request.name)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error

    return SubcategoryResponse(
        id=row["id"],
        name=row["name"],
        is_active=bool(row["is_active"]),
    )


@app.put("/categories/{category_name}/subcategories/{subcategory_name}", response_model=SubcategoryResponse)
def update_subcategory(category_name: str, subcategory_name: str, request: NameRequest):
    try:
        row = rename_subcategory(category_name, subcategory_name, request.name)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error

    return SubcategoryResponse(
        id=row["id"],
        name=row["name"],
        is_active=bool(row["is_active"]),
    )


@app.patch(
    "/categories/{category_name}/subcategories/{subcategory_name}/deactivate",
    response_model=SubcategoryResponse,
)
def deactivate_subcategory_endpoint(category_name: str, subcategory_name: str):
    try:
        row = deactivate_subcategory(category_name, subcategory_name)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error

    return SubcategoryResponse(
        id=row["id"],
        name=row["name"],
        is_active=bool(row["is_active"]),
    )


@app.patch(
    "/categories/{category_name}/subcategories/{subcategory_name}/activate",
    response_model=SubcategoryResponse,
)
def activate_subcategory_endpoint(category_name: str, subcategory_name: str):
    try:
        row = activate_subcategory(category_name, subcategory_name)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error

    return SubcategoryResponse(
        id=row["id"],
        name=row["name"],
        is_active=bool(row["is_active"]),
    )


@app.delete("/categories/{category_name}/subcategories/{subcategory_name}")
def remove_subcategory(category_name: str, subcategory_name: str):
    try:
        delete_subcategory(category_name, subcategory_name)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error

    return {"deleted": subcategory_name}

