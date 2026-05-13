import psycopg2
import sys

try:
    conn = psycopg2.connect(
        host="aws-1-us-east-1.pooler.supabase.com",
        port=5432,
        user="postgres.pmtsbscmlzfoqxhhvkrj",
        password="wtb11$$wesf",
        dbname="postgres",
        sslmode="require"
    )
    print("SUCCESS")
    conn.close()
except Exception as e:
    print(f"FAILED: {e}")
    sys.exit(1)
