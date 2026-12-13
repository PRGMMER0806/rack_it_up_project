"""Run the copied Resource Management API with the repository's existing env keys."""

import os
import sys
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
SERVICE = Path(__file__).resolve().parent / "resource-management"
load_dotenv(ROOT / ".env")
# The teammate's uploaded engine keeps its provider credentials in its own .env.
# Read them at runtime (without copying the file into this isolated workspace)
# so the copied Resource Management service can reach YouTube and web search.
UPLOADED_RESOURCE_ENV = (
    ROOT / "resource management engine" / "ott_platform_resource_assembler_abishek" / ".env"
)
if UPLOADED_RESOURCE_ENV.is_file():
    load_dotenv(UPLOADED_RESOURCE_ENV, override=False)
os.chdir(SERVICE)
sys.path.insert(0, str(SERVICE))

import uvicorn  # noqa: E402

uvicorn.run("app.main:app", host="127.0.0.1", port=8001, reload=False)
