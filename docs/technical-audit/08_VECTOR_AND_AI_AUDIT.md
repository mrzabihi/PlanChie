# 08 — Vector & AI Audit

> Vector database, embeddings, retrieval, model integration, and AI agent security.
> References OWASP LLM Top 10.

## 1. Current state

- **No vector database deployed.** pgvector is planned (ADR-0006) but no embedding table exists.
- **No LLM integration in the request path.** The product works fully without AI
  (non-negotiable #14).
- **Recommendation engine** is rule-based today (`packages/core/src/discovery/**`), not
  embedding-based.

## 2. Assessment

Because there is no vector store and no LLM in production paths, the OWASP LLM Top 10 risks are
**not currently exploitable**. This is the correct posture: a vector DB is optional
infrastructure, not a default.

## 3. Requirements before any vector/AI feature ships

| ID | Requirement | Why |
|---|---|---|
| AI-1 | Source of truth stays transactional — embeddings never authorize access | OWASP LLM / ASVS |
| AI-2 | Permission-aware retrieval — filter by visibility **before** retrieval, re-check after | private plans must never leak |
| AI-3 | Embedding lifecycle — update/delete on source change; track source id + model version | stale/leaked vectors |
| AI-4 | Tenant/user isolation in the vector collection | cross-user retrieval |
| AI-5 | No unrestricted agent access to DB/shell/payment/admin | excessive agency |
| AI-6 | Treat all retrieved/user content as untrusted (prompt injection) | indirect injection |
| AI-7 | Deterministic fallback when the model is unavailable | non-negotiable #10 |

## 4. Findings

| ID | Finding | Severity |
|---|---|---|
| AI-F1 | No vector store exists — nothing to audit yet; document the plan | INFORMATIONAL |
| AI-F2 | Recommendation is rule-based and explainable (good) — keep it as the fallback | INFORMATIONAL |
| AI-F3 | No AI feature may bypass hard constraints (non-negotiable #6) — enforce in any future recommender | (future) |

## 5. Recommendation

Do **not** add a vector DB until a concrete semantic-search/RAG requirement exists with a
documented access-control design. When it does, implement AI-1…AI-7 first.
