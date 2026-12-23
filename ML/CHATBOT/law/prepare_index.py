"""Prepare the LawHelp reference index. Dry run by default. Install httpx and pypdf first."""
import argparse
import json
import os
from pathlib import Path
import re
import time

import httpx
from pypdf import PdfReader

INDEX = "lawhelp-references"
DATA = Path(__file__).resolve().parent / "Data"
SOURCES = {
    "json_pdf.pdf": "Constitution Q&A (reference notes, verify against the current Constitution)",
    "practice.pdf_0.pdf": "Supreme Court of India handbook, 2017 (historical procedure)",
    "output_csv.pdf": "IPC section notes (historical, not current criminal law)",
}


def records():
    for file, label in SOURCES.items():
        reader = PdfReader(DATA / file)
        for page, obj in enumerate(reader.pages, 1):
            content = " ".join((obj.extract_text() or "").split())
            start = 0
            while start < len(content):
                end = min(start + 1350, len(content))
                if end < len(content):
                    boundary = content.rfind(" ", start + 1100, end)
                    if boundary != -1:
                        end = boundary
                chunk = content[start:end].strip()
                if len(chunk) > 50:
                    yield {"_id": f"{file}-{page}-{start}", "source": label, "page": page, "chunk_text": chunk}
                if end == len(content):
                    break
                start = end - 100


def prepare(client, rows):
    control = "https://api.pinecone.io/indexes"
    existing = client.get(control + "/" + INDEX)
    if existing.status_code == 404:
        client.post(control + "/create-for-model", json={
            "name": INDEX, "cloud": "aws", "region": "us-east-1",
            "embed": {"model": "llama-text-embed-v2", "field_map": {"text": "chunk_text"},
                      "metric": "cosine", "write_parameters": {"input_type": "passage", "truncate": "END"},
                      "read_parameters": {"input_type": "query", "truncate": "END"}},
        }).raise_for_status()
    else:
        existing.raise_for_status()
        if existing.json().get("embed", {}).get("field_map") != {"text": "chunk_text"}:
            raise RuntimeError("Another index already uses this name. Review before importing.")
    for _ in range(60):
        info = client.get(control + "/" + INDEX).raise_for_status().json()
        if info["status"]["ready"]:
            break
        time.sleep(3)
    else:
        raise RuntimeError("The index is not ready. Retry later.")
    host = info["host"]
    if not re.fullmatch(r"[a-z0-9.-]+\.pinecone\.io", host):
        raise RuntimeError("Unexpected index host")
    base = f"https://{host}/records/namespaces/lawhelp"
    for i in range(0, len(rows), 32):
        payload = "\n".join(json.dumps(row) for row in rows[i:i+32]) + "\n"
        for attempt in range(4):
            result = client.post(base + "/upsert", content=payload, headers={"Content-Type": "application/x-ndjson"})
            if result.status_code != 429:
                break
            time.sleep(20)
        result.raise_for_status()
    for _ in range(10):
        time.sleep(3)
        response = client.post(base + "/search", json={
            "query": {"inputs": {"text": "Constitution of India"}, "top_k": 1},
            "fields": ["source"],
        }).raise_for_status()
        if response.json()["result"]["hits"]:
            print("Search verified. Set PINECONE_INDEX_HOST to", host)
            return
    raise RuntimeError("Search has not returned a record yet.")


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--apply", action="store_true", help="Create the index if missing and upload reference chunks")
    run = args.parse_args()
    rows = list(records())
    if not rows:
        raise SystemExit("No reference text extracted.")
    print(len(rows), "reference chunks prepared.")
    if run.apply:
        with httpx.Client(headers={"Api-Key": os.environ["PINECONE_API_KEY"],
                                   "X-Pinecone-Api-Version": "2025-10"}, timeout=60) as client:
            prepare(client, rows)
