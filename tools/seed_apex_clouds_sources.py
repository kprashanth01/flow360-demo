from __future__ import annotations

import argparse
import json
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
sys.path.insert(0, str(BACKEND))

from app.config import get_settings  # noqa: E402
from apex_clouds_seed_data import (  # noqa: E402
    APEX_ACCOUNT_NAME,
    APEX_METRICS,
    APEX_MEMORY_CARDS,
    APEX_RISK_TREND,
    APEX_SOURCE_ENTRIES,
)
from app.services.embeddings import EmbeddingService  # noqa: E402
from app.services.llamaindex_adapter import chunk_text  # noqa: E402
from app.services.store import PlatformStore  # noqa: E402


SEED_BATCH = "apex-clouds-source-v1"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Seed Apex Clouds organizational source data.")
    parser.add_argument("--account-id", default="", help="Existing account id. Optional if account name is unique.")
    parser.add_argument("--account-name", default=APEX_ACCOUNT_NAME, help="Existing company account name.")
    parser.add_argument("--auth-email", default="", help="Optional login email to locate the existing company account.")
    return parser.parse_args()


def find_account(client: Any, account_id: str, account_name: str, auth_email: str) -> dict[str, Any]:
    rows = client.table("accounts").select("*").execute().data or []
    normalized_name = account_name.strip().lower()
    normalized_email = auth_email.strip().lower()
    for row in rows:
        metadata = row.get("metadata") or {}
        if account_id and row.get("id") == account_id:
            return row
        if normalized_email and str(metadata.get("auth_email", "")).lower() == normalized_email:
            return row
        if str(row.get("name", "")).strip().lower() == normalized_name:
            return row
    raise SystemExit(
        "Could not find an existing Apex Clouds account. Pass --account-id or --auth-email for the company login you already created."
    )


def clear_previous_seed(client: Any, account_id: str) -> None:
    docs = client.table("documents").select("id,metadata").eq("account_id", account_id).execute().data or []
    for doc in docs:
        if (doc.get("metadata") or {}).get("seed_batch") == SEED_BATCH:
            client.table("documents").delete().eq("id", doc["id"]).execute()

    cards = (
        client.table("memory_cards")
        .select("id,metadata")
        .eq("entity_type", "account")
        .eq("entity_id", account_id)
        .execute()
        .data
        or []
    )
    for card in cards:
        if (card.get("metadata") or {}).get("seed_batch") == SEED_BATCH:
            client.table("memory_cards").delete().eq("id", card["id"]).execute()


def upsert_account_profile(client: Any, account: dict[str, Any]) -> None:
    metadata = dict(account.get("metadata") or {})
    metadata.update(
        {
            "company_type": "Cloud infrastructure SaaS",
            "primary_products": ["Managed Kubernetes", "Observability", "Cloud cost governance", "Premium support"],
            "source_data_scope": ["customer CRM", "meetings", "emails", "documents", "notes", "policies", "risk records"],
            "domain": "saas_customer_success",
            "supports_candidates": False,
            "primary_user": "Customer Success Manager",
            "metrics": APEX_METRICS,
            "risk_trend": APEX_RISK_TREND,
        }
    )
    client.table("accounts").update(
        {
            "name": account.get("name") or APEX_ACCOUNT_NAME,
            "segment": account.get("segment") or "B2B SaaS / Cloud Infrastructure",
            "health": "red",
            "renewal_date": "2026-09-30",
            "metadata": metadata,
            "updated_at": datetime.now(UTC).isoformat(),
        }
    ).eq("id", account["id"]).execute()


def workspace_text(value: str, account_name: str) -> str:
    return value.replace(APEX_ACCOUNT_NAME, account_name)


def seed_documents(store: PlatformStore, account_id: str, account_name: str) -> int:
    assert store.client is not None
    count = 0
    for entry in APEX_SOURCE_ENTRIES:
        document_id = f"doc-seed-{entry['id'].replace('src-', '')}"
        metadata = {
            "seed_batch": SEED_BATCH,
            "source_entry_id": entry["id"],
            "collection": entry["collection"],
            "fields": entry["fields"],
        }
        document = {
            "id": document_id,
            "account_id": account_id,
            "title": workspace_text(entry["title"], account_name),
            "source_type": entry["source_type"],
            "content": workspace_text(entry["content"], account_name),
            "metadata": metadata,
            "created_at": datetime.now(UTC).isoformat(),
        }
        store.client.table("documents").upsert(document).execute()

        rows = []
        for position, chunk in enumerate(chunk_text(workspace_text(entry["content"], account_name))):
            rows.append(
                {
                    "id": f"{document_id}-chunk-{position + 1}",
                    "document_id": document_id,
                    "account_id": account_id,
                    "chunk_index": position,
                    "content": chunk,
                    "embedding": store.embeddings.embed(chunk),
                    "metadata": {
                        "title": workspace_text(entry["title"], account_name),
                        "source_type": entry["source_type"],
                        "collection": entry["collection"],
                        "seed_batch": SEED_BATCH,
                    },
                }
            )
        if rows:
            store.client.table("document_chunks").upsert(rows).execute()
        count += 1
    return count


def seed_memory_cards(client: Any, account_id: str, account_name: str) -> int:
    rows = []
    for card in APEX_MEMORY_CARDS:
        next_card = dict(card)
        next_card["entity_id"] = account_id
        next_card["title"] = workspace_text(next_card["title"], account_name)
        next_card["summary"] = workspace_text(next_card["summary"], account_name)
        next_card["metadata"] = {**(next_card.get("metadata") or {}), "seed_batch": SEED_BATCH}
        next_card["updated_at"] = datetime.now(UTC).isoformat()
        rows.append(next_card)
    if rows:
        client.table("memory_cards").upsert(rows).execute()
    return len(rows)


def main() -> None:
    args = parse_args()
    settings = get_settings()
    store = PlatformStore(settings, EmbeddingService(settings))
    if not store.client:
        raise SystemExit("Supabase is not configured. Add backend/.env credentials before seeding Apex Clouds.")

    account = find_account(store.client, args.account_id, args.account_name, args.auth_email)
    clear_previous_seed(store.client, account["id"])
    upsert_account_profile(store.client, account)
    account_name = account.get("name") or args.account_name
    document_count = seed_documents(store, account["id"], account_name)
    memory_count = seed_memory_cards(store.client, account["id"], account_name)

    print(
        json.dumps(
            {
                "account_id": account["id"],
                "account_name": account.get("name"),
                "documents_seeded": document_count,
                "memory_cards_seeded": memory_count,
                "planner_runs_seeded": 0,
                "recommendations_seeded": 0,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
