import json
import os
import sqlite3
from pathlib import Path
from typing import Optional

BASE_DIR = Path(__file__).parent
DEFAULT_DB_PATH = BASE_DIR / "receipts.db"
DEFAULT_CATEGORIES = [
    "Food",
    "Hygiene",
    "Household",
    "Transportation",
    "Entertainment",
    "Clothing",
    "Other",
]
DEFAULT_TAXONOMY = {
    "Food": ["Dairy & Eggs", "Meat & Fish", "Bakery", "Produce", "Beverages", "Snacks & Sweets", "Frozen", "Condiments & Sauces", "Grains & Pasta", "Other"],
    "Hygiene": ["Personal Care", "Oral Care", "Hair Care", "Skincare", "Other"],
    "Household": ["Cleaning Supplies", "Paper Products", "Laundry", "Kitchen Supplies", "Other"],
    "Transportation": ["Fuel", "Public Transport", "Parking", "Other"],
    "Entertainment": ["Books & Magazines", "Electronics", "Leisure", "Other"],
    "Clothing": ["Tops", "Bottoms", "Footwear", "Accessories", "Other"],
    "Other": ["General"],
}


def get_db_path() -> Path:
    configured = os.environ.get("RECEIPTS_DB_PATH")
    if configured:
        return Path(configured)
    return DEFAULT_DB_PATH


def get_connection() -> sqlite3.Connection:
    connection = sqlite3.connect(get_db_path(), timeout=30)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def _clean_name(name: str, label: str) -> str:
    cleaned = (name or "").strip()
    if not cleaned:
        raise ValueError(f"{label} name cannot be empty")
    return cleaned


def _ensure_category(cursor: sqlite3.Cursor, name: str) -> int:
    cleaned = _clean_name(name, "Category")
    cursor.execute("INSERT OR IGNORE INTO categories (name, is_active) VALUES (?, 1)", (cleaned,))
    cursor.execute("SELECT id FROM categories WHERE name = ?", (cleaned,))
    row = cursor.fetchone()
    if not row:
        raise ValueError(f"Category not found after ensure: {cleaned}")
    return int(row["id"])


def _migrate_legacy_products(connection: sqlite3.Connection):
    cursor = connection.cursor()
    columns = {
        row["name"] for row in cursor.execute("PRAGMA table_info(products)").fetchall()
    }
    # If category_id and subcategory_name exist, schema is already normalized.
    if "category_id" in columns and "subcategory_name" in columns:
        return

    # Legacy schema expected to have category/tags text columns.
    legacy_rows = cursor.execute("SELECT * FROM products ORDER BY id ASC").fetchall()

    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS products_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_id INTEGER NOT NULL,
            product_pl TEXT,
            product_en TEXT,
            quantity REAL,
            unit_price REAL,
            total REAL,
            discount REAL,
            final_total REAL,
            category_id INTEGER NOT NULL,
            subcategory_name TEXT,
            FOREIGN KEY(job_id) REFERENCES jobs(id) ON DELETE CASCADE,
            FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE RESTRICT
        )
        """
    )

    fallback_category_id = _ensure_category(cursor, "Other")

    for row in legacy_rows:
        category_name = (row["category"] or "").strip() if "category" in row.keys() else ""
        if category_name:
            category_id = _ensure_category(cursor, category_name)
        else:
            category_id = fallback_category_id

        cursor.execute(
            """
            INSERT INTO products_new (
                id,
                job_id,
                product_pl,
                product_en,
                quantity,
                unit_price,
                total,
                discount,
                final_total,
                category_id,
                subcategory_name
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                row["id"],
                row["job_id"],
                row["product_pl"],
                row["product_en"],
                row["quantity"],
                row["unit_price"],
                row["total"],
                row["discount"],
                row["final_total"],
                category_id,
                (row["subcategory_name"] if "subcategory_name" in row.keys() else None),
            ),
        )


    cursor.execute("DROP TABLE products")
    cursor.execute("ALTER TABLE products_new RENAME TO products")


def init_db():
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS jobs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                image_filename TEXT NOT NULL,
                image_path TEXT NOT NULL,
                taxonomy_json TEXT,
                status TEXT NOT NULL DEFAULT 'queued',
                retailer TEXT,
                receipt_date TEXT,
                total_paid REAL,
                result_path TEXT,
                error_message TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        job_columns = {
            row["name"] for row in cursor.execute("PRAGMA table_info(jobs)").fetchall()
        }
        if "taxonomy_json" not in job_columns:
            cursor.execute("ALTER TABLE jobs ADD COLUMN taxonomy_json TEXT")
        if "environment_id" not in job_columns:
            cursor.execute("ALTER TABLE jobs ADD COLUMN environment_id TEXT")

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        # Backward-compatible migration for pre-is_active DBs.
        category_columns = {
            row["name"]
            for row in cursor.execute("PRAGMA table_info(categories)").fetchall()
        }
        if "is_active" not in category_columns:
            cursor.execute(
                "ALTER TABLE categories ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1"
            )

        for category_name in DEFAULT_CATEGORIES:
            cursor.execute(
                "INSERT OR IGNORE INTO categories (name, is_active) VALUES (?, 1)",
                (category_name,),
            )

        # Create normalized products schema if products table does not exist yet.
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id INTEGER NOT NULL,
                product_pl TEXT,
                product_en TEXT,
                quantity REAL,
                unit_price REAL,
                total REAL,
                discount REAL,
                final_total REAL,
                subcategory_name TEXT,
                category_id INTEGER NOT NULL,
                FOREIGN KEY(job_id) REFERENCES jobs(id) ON DELETE CASCADE,
                FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE RESTRICT
            )
            """
        )

        product_columns = {
            row["name"] for row in cursor.execute("PRAGMA table_info(products)").fetchall()
        }
        if "subcategory_name" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN subcategory_name TEXT")
        if "category_confidence" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN category_confidence INTEGER")
        if "category_reason" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN category_reason TEXT")
        if "category_alt" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN category_alt TEXT")
        if "subcategory_alt" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN subcategory_alt TEXT")
        if "category_emoji" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN category_emoji TEXT")
        if "category_color" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN category_color TEXT")
        if "category_alt_emoji" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN category_alt_emoji TEXT")
        if "category_alt_color" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN category_alt_color TEXT")
        if "subcategory_emoji" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN subcategory_emoji TEXT")
        if "subcategory_alt_emoji" not in product_columns:
            cursor.execute("ALTER TABLE products ADD COLUMN subcategory_alt_emoji TEXT")

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS subcategories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(category_id, name),
                FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE CASCADE
            )
            """
        )

        subcategory_columns = {
            row["name"] for row in cursor.execute("PRAGMA table_info(subcategories)").fetchall()
        }
        if "is_active" not in subcategory_columns:
            cursor.execute(
                "ALTER TABLE subcategories ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1"
            )

        for cat_name, subcategory_names in DEFAULT_TAXONOMY.items():
            cursor.execute("SELECT id FROM categories WHERE name = ?", (cat_name,))
            cat_row = cursor.fetchone()
            if cat_row:
                for sub_name in subcategory_names:
                    cursor.execute(
                        "INSERT OR IGNORE INTO subcategories (category_id, name, is_active) VALUES (?, ?, 1)",
                        (int(cat_row["id"]), sub_name),
                    )

        _migrate_legacy_products(connection)
        connection.commit()


def list_categories(include_inactive: bool = False):
    with get_connection() as connection:
        cursor = connection.cursor()
        if include_inactive:
            cursor.execute(
                "SELECT id, name, is_active FROM categories ORDER BY name COLLATE NOCASE"
            )
        else:
            cursor.execute(
                "SELECT id, name, is_active FROM categories WHERE is_active = 1 ORDER BY name COLLATE NOCASE"
            )
        return cursor.fetchall()


def add_category(name: str):
    cleaned = _clean_name(name, "Category")
    with get_connection() as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(
                "INSERT INTO categories (name, is_active) VALUES (?, 1)",
                (cleaned,),
            )
            connection.commit()
        except sqlite3.IntegrityError as error:
            raise ValueError("Category already exists") from error

        cursor.execute(
            "SELECT id, name, is_active FROM categories WHERE id = ?",
            (cursor.lastrowid,),
        )
        return cursor.fetchone()


def rename_category(current_name: str, new_name: str):
    current_clean = _clean_name(current_name, "Category")
    new_clean = _clean_name(new_name, "Category")
    with get_connection() as connection:
        cursor = connection.cursor()
        try:
            cursor.execute(
                "UPDATE categories SET name = ? WHERE name = ?",
                (new_clean, current_clean),
            )
            if cursor.rowcount != 1:
                raise LookupError("Category not found")
            connection.commit()
        except sqlite3.IntegrityError as error:
            raise ValueError("Category already exists") from error

        cursor.execute(
            "SELECT id, name, is_active FROM categories WHERE name = ?",
            (new_clean,),
        )
        return cursor.fetchone()


def deactivate_category(name: str):
    cleaned = _clean_name(name, "Category")
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            "UPDATE categories SET is_active = 0 WHERE name = ?",
            (cleaned,),
        )
        if cursor.rowcount != 1:
            raise LookupError("Category not found")
        connection.commit()

        cursor.execute(
            "SELECT id, name, is_active FROM categories WHERE name = ?",
            (cleaned,),
        )
        return cursor.fetchone()


def activate_category(name: str):
    cleaned = _clean_name(name, "Category")
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            "UPDATE categories SET is_active = 1 WHERE name = ?",
            (cleaned,),
        )
        if cursor.rowcount != 1:
            raise LookupError("Category not found")
        connection.commit()

        cursor.execute(
            "SELECT id, name, is_active FROM categories WHERE name = ?",
            (cleaned,),
        )
        return cursor.fetchone()


def delete_category(name: str):
    cleaned = _clean_name(name, "Category")
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute("SELECT COUNT(*) AS count FROM categories")
        total = int(cursor.fetchone()["count"])
        if total <= 1:
            raise ValueError("At least one category must remain")

        cursor.execute(
            """
            SELECT COUNT(*) AS count
            FROM products p
            JOIN categories c ON c.id = p.category_id
            WHERE c.name = ?
            """,
            (cleaned,),
        )
        usage = int(cursor.fetchone()["count"])
        if usage > 0:
            raise ValueError("Category is in use by receipt items; deactivate instead")

        cursor.execute("DELETE FROM categories WHERE name = ?", (cleaned,))
        if cursor.rowcount != 1:
            raise LookupError("Category not found")
        connection.commit()


def list_subcategories(category_name: str, include_inactive: bool = False):
    with get_connection() as connection:
        cursor = connection.cursor()
        if include_inactive:
            cursor.execute(
                """
                SELECT s.id, s.name, s.is_active
                FROM subcategories s
                JOIN categories c ON c.id = s.category_id
                WHERE c.name = ?
                ORDER BY s.name COLLATE NOCASE
                """,
                (category_name,),
            )
        else:
            cursor.execute(
                """
                SELECT s.id, s.name, s.is_active
                FROM subcategories s
                JOIN categories c ON c.id = s.category_id
                WHERE c.name = ? AND s.is_active = 1
                ORDER BY s.name COLLATE NOCASE
                """,
                (category_name,),
            )
        return cursor.fetchall()


def add_subcategory(category_name: str, subcategory_name: str):
    cat_clean = _clean_name(category_name, "Category")
    sub_clean = _clean_name(subcategory_name, "Subcategory")
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute("SELECT id FROM categories WHERE name = ?", (cat_clean,))
        cat_row = cursor.fetchone()
        if not cat_row:
            raise LookupError("Category not found")
        category_id = int(cat_row["id"])
        try:
            cursor.execute(
                "INSERT INTO subcategories (category_id, name, is_active) VALUES (?, ?, 1)",
                (category_id, sub_clean),
            )
            connection.commit()
        except sqlite3.IntegrityError as error:
            raise ValueError("Subcategory already exists") from error

        cursor.execute(
            "SELECT id, name, is_active FROM subcategories WHERE id = ?",
            (cursor.lastrowid,),
        )
        return cursor.fetchone()


def rename_subcategory(category_name: str, current_name: str, new_name: str):
    cat_clean = _clean_name(category_name, "Category")
    current_clean = _clean_name(current_name, "Subcategory")
    new_clean = _clean_name(new_name, "Subcategory")
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute("SELECT id FROM categories WHERE name = ?", (cat_clean,))
        cat_row = cursor.fetchone()
        if not cat_row:
            raise LookupError("Category not found")
        category_id = int(cat_row["id"])
        try:
            cursor.execute(
                "UPDATE subcategories SET name = ? WHERE category_id = ? AND name = ?",
                (new_clean, category_id, current_clean),
            )
            if cursor.rowcount != 1:
                raise LookupError("Subcategory not found")
            connection.commit()
        except sqlite3.IntegrityError as error:
            raise ValueError("Subcategory already exists") from error

        cursor.execute(
            "SELECT id, name, is_active FROM subcategories WHERE category_id = ? AND name = ?",
            (category_id, new_clean),
        )
        return cursor.fetchone()


def deactivate_subcategory(category_name: str, name: str):
    cat_clean = _clean_name(category_name, "Category")
    sub_clean = _clean_name(name, "Subcategory")
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute("SELECT id FROM categories WHERE name = ?", (cat_clean,))
        cat_row = cursor.fetchone()
        if not cat_row:
            raise LookupError("Category not found")
        category_id = int(cat_row["id"])
        cursor.execute(
            "UPDATE subcategories SET is_active = 0 WHERE category_id = ? AND name = ?",
            (category_id, sub_clean),
        )
        if cursor.rowcount != 1:
            raise LookupError("Subcategory not found")
        connection.commit()

        cursor.execute(
            "SELECT id, name, is_active FROM subcategories WHERE category_id = ? AND name = ?",
            (category_id, sub_clean),
        )
        return cursor.fetchone()


def activate_subcategory(category_name: str, name: str):
    cat_clean = _clean_name(category_name, "Category")
    sub_clean = _clean_name(name, "Subcategory")
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute("SELECT id FROM categories WHERE name = ?", (cat_clean,))
        cat_row = cursor.fetchone()
        if not cat_row:
            raise LookupError("Category not found")
        category_id = int(cat_row["id"])
        cursor.execute(
            "UPDATE subcategories SET is_active = 1 WHERE category_id = ? AND name = ?",
            (category_id, sub_clean),
        )
        if cursor.rowcount != 1:
            raise LookupError("Subcategory not found")
        connection.commit()

        cursor.execute(
            "SELECT id, name, is_active FROM subcategories WHERE category_id = ? AND name = ?",
            (category_id, sub_clean),
        )
        return cursor.fetchone()


def delete_subcategory(category_name: str, name: str):
    cat_clean = _clean_name(category_name, "Category")
    sub_clean = _clean_name(name, "Subcategory")
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute("SELECT id FROM categories WHERE name = ?", (cat_clean,))
        cat_row = cursor.fetchone()
        if not cat_row:
            raise LookupError("Category not found")
        category_id = int(cat_row["id"])

        cursor.execute(
            "SELECT COUNT(*) AS count FROM products WHERE subcategory_name = ? AND category_id = ?",
            (sub_clean, category_id),
        )
        usage = int(cursor.fetchone()["count"])
        if usage > 0:
            raise ValueError("Subcategory is in use by receipt items; deactivate instead")

        cursor.execute(
            "DELETE FROM subcategories WHERE category_id = ? AND name = ?",
            (category_id, sub_clean),
        )
        if cursor.rowcount != 1:
            raise LookupError("Subcategory not found")
        connection.commit()


def create_job(image_filename: str, image_path: str, taxonomy=None) -> int:
    taxonomy_json = json.dumps(taxonomy or [])
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            INSERT INTO jobs (image_filename, image_path, taxonomy_json, environment_id, status)
            VALUES (?, ?, ?, ?, 'queued')
            """,
            (image_filename, image_path, taxonomy_json, None),
        )
        connection.commit()
        return int(cursor.lastrowid)


def create_job_scoped(image_filename: str, image_path: str, environment_id: Optional[str], taxonomy=None) -> int:
    taxonomy_json = json.dumps(taxonomy or [])
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            INSERT INTO jobs (image_filename, image_path, taxonomy_json, environment_id, status)
            VALUES (?, ?, ?, ?, 'queued')
            """,
            (image_filename, image_path, taxonomy_json, environment_id),
        )
        connection.commit()
        return int(cursor.lastrowid)


def get_job(job_id: int, environment_id: Optional[str] = None):
    with get_connection() as connection:
        cursor = connection.cursor()
        if environment_id:
            cursor.execute("SELECT * FROM jobs WHERE id = ? AND environment_id = ?", (job_id, environment_id))
        else:
            cursor.execute("SELECT * FROM jobs WHERE id = ?", (job_id,))
        return cursor.fetchone()


def list_jobs(status: Optional[str] = None, environment_id: Optional[str] = None):
    with get_connection() as connection:
        cursor = connection.cursor()
        if status and environment_id:
            cursor.execute(
                "SELECT * FROM jobs WHERE status = ? AND environment_id = ? ORDER BY id DESC",
                (status, environment_id),
            )
        elif status:
            cursor.execute(
                "SELECT * FROM jobs WHERE status = ? ORDER BY id DESC",
                (status,),
            )
        elif environment_id:
            cursor.execute(
                "SELECT * FROM jobs WHERE environment_id = ? ORDER BY id DESC",
                (environment_id,),
            )
        else:
            cursor.execute("SELECT * FROM jobs ORDER BY id DESC")
        return cursor.fetchall()


def purge_expired_jobs(retention_days: int = 30):
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            SELECT id, image_path, result_path
            FROM jobs
            WHERE created_at < datetime('now', ?)
            """,
            (f"-{retention_days} days",),
        )
        expired_rows = cursor.fetchall()

        for row in expired_rows:
            image_path = row["image_path"]
            result_path = row["result_path"]
            if image_path:
                path = Path(image_path)
                if path.exists():
                    path.unlink(missing_ok=True)
            if result_path:
                path = Path(result_path)
                if path.exists():
                    path.unlink(missing_ok=True)

        cursor.execute(
            "DELETE FROM jobs WHERE created_at < datetime('now', ?)",
            (f"-{retention_days} days",),
        )
        connection.commit()


def claim_next_queued_job():
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            "SELECT * FROM jobs WHERE status = 'queued' ORDER BY id ASC LIMIT 1"
        )
        row = cursor.fetchone()
        if not row:
            return None

        cursor.execute(
            """
            UPDATE jobs
            SET status = 'processing', updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND status = 'queued'
            """,
            (row["id"],),
        )
        if cursor.rowcount != 1:
            return None

        connection.commit()
        cursor.execute("SELECT * FROM jobs WHERE id = ?", (row["id"],))
        return cursor.fetchone()


def set_job_done(job_id: int, result_path: str, retailer: str, receipt_date: str, total_paid: float):
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            UPDATE jobs
            SET status = 'done',
                result_path = ?,
                retailer = ?,
                receipt_date = ?,
                total_paid = ?,
                error_message = NULL,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (result_path, retailer, receipt_date, total_paid, job_id),
        )
        connection.commit()


def set_job_error(job_id: int, error_message: str):
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            UPDATE jobs
            SET status = 'error',
                error_message = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (error_message, job_id),
        )
        connection.commit()


def requeue_job(job_id: int, environment_id: Optional[str] = None) -> bool:
    """Reset a job back to 'queued' so the worker reprocesses it.

    Only jobs in 'error' state can be requeued. Returns True if a row was updated.
    """
    with get_connection() as connection:
        cursor = connection.cursor()
        if environment_id:
            cursor.execute(
                """
                UPDATE jobs
                SET status = 'queued',
                    error_message = NULL,
                    result_path = NULL,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND environment_id = ? AND status = 'error'
                """,
                (job_id, environment_id),
            )
        else:
            cursor.execute(
                """
                UPDATE jobs
                SET status = 'queued',
                    error_message = NULL,
                    result_path = NULL,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND status = 'error'
                """,
                (job_id,),
            )
        connection.commit()
        return cursor.rowcount > 0


def delete_job(job_id: int, environment_id: Optional[str] = None) -> bool:
    """Delete a job (and its products via FK cascade) and best-effort remove
    its associated image and result files. Returns True if a row was deleted.
    """
    with get_connection() as connection:
        cursor = connection.cursor()
        if environment_id:
            cursor.execute(
                "SELECT image_path, result_path FROM jobs WHERE id = ? AND environment_id = ?",
                (job_id, environment_id),
            )
        else:
            cursor.execute(
                "SELECT image_path, result_path FROM jobs WHERE id = ?",
                (job_id,),
            )
        row = cursor.fetchone()
        if not row:
            return False

        image_path = row["image_path"]
        result_path = row["result_path"]
        for raw in (image_path, result_path):
            if not raw:
                continue
            path = Path(raw)
            if path.exists():
                path.unlink(missing_ok=True)

        if environment_id:
            cursor.execute(
                "DELETE FROM jobs WHERE id = ? AND environment_id = ?",
                (job_id, environment_id),
            )
        else:
            cursor.execute("DELETE FROM jobs WHERE id = ?", (job_id,))
        connection.commit()
        return cursor.rowcount > 0


def replace_products(job_id: int, items):
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute("DELETE FROM products WHERE job_id = ?", (job_id,))

        fallback_category_id = _ensure_category(cursor, "Uncategorized")

        for item in items:
            category_name = (item.get("category") or "").strip()
            if category_name:
                # Auto-create unknown categories so the AI's suggestion isn't
                # silently replaced by a generic fallback.
                category_id = _ensure_category(cursor, category_name)
            else:
                category_id = fallback_category_id

            cursor.execute(
                """
                INSERT INTO products (
                    job_id,
                    product_pl,
                    product_en,
                    quantity,
                    unit_price,
                    total,
                    discount,
                    final_total,
                    category_id,
                    subcategory_name,
                    category_confidence,
                    category_reason,
                    category_alt,
                    subcategory_alt,
                    category_emoji,
                    category_color,
                    category_alt_emoji,
                    category_alt_color,
                    subcategory_emoji,
                    subcategory_alt_emoji
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    job_id,
                    item.get("product_pl"),
                    item.get("product_en"),
                    item.get("quantity"),
                    item.get("unit_price"),
                    item.get("total"),
                    item.get("discount"),
                    item.get("final_total"),
                    category_id,
                    item.get("subcategory"),
                    item.get("category_confidence"),
                    item.get("category_reason"),
                    item.get("category_alt"),
                    item.get("subcategory_alt"),
                    item.get("category_emoji"),
                    item.get("category_color"),
                    item.get("category_alt_emoji"),
                    item.get("category_alt_color"),
                    item.get("subcategory_emoji"),
                    item.get("subcategory_alt_emoji"),
                ),
            )

        connection.commit()


def get_products_for_job(job_id: int):
    with get_connection() as connection:
        cursor = connection.cursor()
        cursor.execute(
            """
            SELECT
                p.id,
                p.job_id,
                p.product_pl,
                p.product_en,
                p.quantity,
                p.unit_price,
                p.total,
                p.discount,
                p.final_total,
                c.name AS category,
                p.subcategory_name AS subcategory,
                p.category_confidence,
                p.category_reason,
                p.category_alt,
                p.subcategory_alt,
                p.category_emoji,
                p.category_color,
                p.category_alt_emoji,
                p.category_alt_color,
                p.subcategory_emoji,
                p.subcategory_alt_emoji
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE p.job_id = ?
            ORDER BY p.id ASC
            """,
            (job_id,),
        )
        return cursor.fetchall()
