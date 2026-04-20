#!/usr/bin/env python
"""Start the Receipts API service."""
import uvicorn
import sys

if __name__ == "__main__":
    uvicorn.run("api:app", host="0.0.0.0", port=8000, reload=False)
