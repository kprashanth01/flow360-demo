from __future__ import annotations

APEX_ACCOUNT_ID = "acct-apexcloud-systems-481406"
APEX_ACCOUNT_NAME = "ApexCloud Systems"

APEX_METRICS = [
    {"label": "Source records", "value": "19", "delta": "CRM, meetings, emails, notes, docs, policies"},
    {"label": "At-risk ARR", "value": "USD 5.8M", "delta": "NimbusPay + MetroBank + OrionCRM"},
    {"label": "Pending approvals", "value": "4", "delta": "SLA credit, pricing, security, escalation"},
    {"label": "Memory confidence", "value": "92%", "delta": "source-backed"},
]

APEX_RISK_TREND = [
    {"day": "Mon", "risk": 54, "confidence": 72},
    {"day": "Tue", "risk": 63, "confidence": 78},
    {"day": "Wed", "risk": 71, "confidence": 84},
    {"day": "Thu", "risk": 78, "confidence": 88},
    {"day": "Fri", "risk": 84, "confidence": 92},
]

APEX_ACCOUNTS = [
    {
        "id": APEX_ACCOUNT_ID,
        "name": APEX_ACCOUNT_NAME,
        "segment": "B2B SaaS / Cloud Infrastructure",
        "domain": "saas_customer_success",
        "health": "watch",
        "renewal_date": None,
        "description": "ApexCloud Systems workspace with accumulated customer success, support, CRM, policy, and revenue-operations memory.",
        "supports_candidates": False,
        "primary_user": "Customer Success Manager",
        "metadata": {
            "company_type": "Cloud infrastructure SaaS",
            "primary_products": ["Managed Kubernetes", "Observability", "Cloud cost governance", "Premium support"],
            "domain": "saas_customer_success",
            "supports_candidates": False,
            "primary_user": "Customer Success Manager",
            "metrics": APEX_METRICS,
            "risk_trend": APEX_RISK_TREND,
        },
        "metrics": APEX_METRICS,
        "risk_trend": APEX_RISK_TREND,
    }
]

APEX_SOURCE_ENTRIES = [
    {
        "id": "src-apex-crm-nimbuspay",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "crm",
        "source_type": "crm_account_profile",
        "title": "CRM Account Profile - NimbusPay",
        "fields": {"customer": "NimbusPay", "arr": "USD 2.1M", "renewal_date": "2026-09-20", "health": "red"},
        "content": "NimbusPay is an enterprise payments customer using ApexCloud managed Kubernetes and observability. Renewal date is September 20, 2026. USD 2.1M ARR is at risk after three June latency incidents. Executive sponsor Suhani Bansal wants a reliability plan before renewal negotiation. CTO Vikram Sethi wants proof that webhook retry storms and queue saturation are being addressed.",
    },
    {
        "id": "src-apex-crm-orioncrm",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "crm",
        "source_type": "crm_account_profile",
        "title": "CRM Account Profile - OrionCRM",
        "fields": {"customer": "OrionCRM", "arr": "USD 1.4M", "expansion": "USD 700K", "health": "amber"},
        "content": "OrionCRM is evaluating ApexCloud cost governance expansion worth USD 700K. Expansion is blocked by security review, disaster recovery evidence, and SOC2 documentation. CISO Dana Wolff needs a concise evidence packet and named technical owner before approving expansion.",
    },
    {
        "id": "src-apex-crm-helioworks",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "crm",
        "source_type": "crm_account_profile",
        "title": "CRM Account Profile - HelioWorks",
        "fields": {"customer": "HelioWorks", "stage": "implementation", "health": "yellow"},
        "content": "HelioWorks is onboarding the observability platform. Go-live is delayed by unresolved SSO mapping, missing alert routing rules, and unclear ownership for runbook sign-off. The customer success team promised a revised launch plan by Friday.",
    },
    {
        "id": "src-apex-crm-bluepeak",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "crm",
        "source_type": "crm_opportunity",
        "title": "CRM Opportunity - BluePeak Retail Pricing Approval",
        "fields": {"customer": "BluePeak Retail", "amount": "USD 480K", "approval": "pricing exception"},
        "content": "BluePeak Retail is ready to expand premium support if ApexCloud approves a 7 percent bridge discount for two quarters. Revenue Operations requires discount reason, expiration date, business impact, and VP approval because the discount is above standard threshold.",
    },
    {
        "id": "src-apex-meeting-nimbuspay-renewal",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "interactions",
        "source_type": "meeting",
        "title": "Meeting Notes - NimbusPay Renewal Recovery Call",
        "fields": {"customer": "NimbusPay", "date": "2026-06-28", "participants": "Suhani Bansal, Vikram Sethi, Priya Shah"},
        "content": "Suhani said NimbusPay will not renew at the current tier unless ApexCloud presents a credible 30-day reliability recovery plan. Vikram asked for a technical RCA, named incident commander, queue saturation mitigation, and weekly progress checkpoint. The customer asked for the first plan before the July 2 steering meeting.",
    },
    {
        "id": "src-apex-meeting-orion-security",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "interactions",
        "source_type": "meeting",
        "title": "Meeting Notes - OrionCRM Security Review",
        "fields": {"customer": "OrionCRM", "date": "2026-06-27", "participants": "Dana Wolff, Samir Rao, Nina Alvarez"},
        "content": "Dana Wolff said OrionCRM needs SOC2 report excerpts, DR test date, encryption summary, and named SRE owner before approving expansion. Samir can provide DR evidence by July 5. Nina can prepare cost governance architecture notes but needs customer security questions by July 1.",
    },
    {
        "id": "src-apex-meeting-helioworks-standup",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "interactions",
        "source_type": "meeting",
        "title": "Meeting Notes - HelioWorks Onboarding Standup",
        "fields": {"customer": "HelioWorks", "date": "2026-06-29", "owner": "Implementation Lead"},
        "content": "HelioWorks go-live is blocked by SSO mapping, alert routing, and runbook sign-off. The customer wants a single owner and revised date. Support says alert routing can be solved in one day if the customer confirms escalation recipients. The implementation lead needs an owner matrix before Friday.",
    },
    {
        "id": "src-apex-email-nimbuspay-escalation",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "interactions",
        "source_type": "email_thread",
        "title": "Email Thread - NimbusPay Executive Escalation",
        "fields": {"customer": "NimbusPay", "from": "Suhani Bansal", "severity": "critical"},
        "content": "Suhani wrote that NimbusPay needs evidence-backed commitments, not generic reassurance. She asked ApexCloud to name the executive owner, incident commander, SRE owner, product owner for alert tuning, customer update cadence, and dates for reliability milestones.",
    },
    {
        "id": "src-apex-email-bluepeak-pricing",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "interactions",
        "source_type": "email_thread",
        "title": "Email Thread - BluePeak Pricing Exception",
        "fields": {"customer": "BluePeak Retail", "from": "Procurement", "deadline": "2026-07-03"},
        "content": "BluePeak procurement requested final premium-support pricing by July 3. They asked whether ApexCloud can approve a 7 percent bridge discount. Revenue Operations needs the proposal to include business impact, expiration after two quarters, and confirmation that discount does not affect SLA credit rights.",
    },
    {
        "id": "src-apex-email-metrobank-sla",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "interactions",
        "source_type": "email_thread",
        "title": "Email Thread - MetroBank SLA Credit Request",
        "fields": {"customer": "MetroBank", "topic": "SLA credit", "severity": "high"},
        "content": "MetroBank requested an SLA credit after observability ingestion lag exceeded the enterprise target for two reporting windows. The support lead says impact is documented, but Finance needs incident date, SLA target, actual performance, and customer impact before approval.",
    },
    {
        "id": "src-apex-document-nimbuspay-rca",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "knowledge",
        "source_type": "document",
        "title": "Document - NimbusPay June Latency RCA",
        "fields": {"customer": "NimbusPay", "owner": "SRE Team", "severity": "critical"},
        "content": "NimbusPay latency incidents were caused by queue saturation during bank settlement windows and duplicate webhook retry storms. Corrective actions are autoscaling threshold increase, retry backoff change, alert deduplication, named incident commander, and customer-facing prevention checklist. Executive notification missed the 30-minute target twice.",
    },
    {
        "id": "src-apex-document-orion-security-pack",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "knowledge",
        "source_type": "document",
        "title": "Document - OrionCRM Security Evidence Pack Summary",
        "fields": {"customer": "OrionCRM", "owner": "Security Team"},
        "content": "Security evidence packet includes SOC2 report excerpt, encryption-at-rest summary, DR test from May 2026, access control overview, and support escalation path. Missing item: named SRE owner for DR questions and customer-specific architecture diagram.",
    },
    {
        "id": "src-apex-note-weekly-revenue-risk",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "interactions",
        "source_type": "note",
        "title": "Note - Weekly Revenue Risk Review",
        "fields": {"author": "Priya Shah", "topic": "revenue risk"},
        "content": "Top risks this week: NimbusPay renewal confidence, OrionCRM expansion security review, BluePeak pricing exception, MetroBank SLA credit, and HelioWorks onboarding delay. Best next actions should name owners, due dates, supporting evidence, and specific customer impact.",
    },
    {
        "id": "src-apex-note-product-alert-tuning",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "interactions",
        "source_type": "note",
        "title": "Note - Product Alert Tuning Constraint",
        "fields": {"author": "Nina Alvarez", "topic": "alert tuning"},
        "content": "Product can deliver duplicate alert suppression by July 19 if SRE provides failure-mode examples by July 5. Do not promise a full platform redesign. The right customer promise is narrower: reduce duplicate Sev-1 alert storms for NimbusPay settlement-window failover.",
    },
    {
        "id": "src-apex-policy-sla-credit",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "knowledge",
        "source_type": "policy",
        "title": "Policy - Enterprise SLA Credit Approval",
        "fields": {"owner": "Finance Ops", "threshold": "above USD 50K"},
        "content": "SLA credits must be tied to documented SLA misses and cannot be bundled into discretionary discounts. Credits above USD 50K require Finance Director approval and evidence of incident date, SLA target, actual performance, and customer impact. Customer-facing language must distinguish contractual credit from goodwill discount.",
    },
    {
        "id": "src-apex-policy-pricing-exception",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "knowledge",
        "source_type": "policy",
        "title": "Policy - Renewal Pricing Exception",
        "fields": {"owner": "Revenue Operations", "max_discount": "8 percent bridge"},
        "content": "A renewal pricing exception may be approved when ARR retention or expansion protection is at risk. Bridge discounts must include amount, reason, expiration date, approval owner, and expected business impact. Discounts above 8 percent require VP Revenue approval. Discounts should not replace SLA credits for verified outages.",
    },
    {
        "id": "src-apex-policy-incident-communication",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "knowledge",
        "source_type": "policy",
        "title": "Policy - Executive Incident Communication",
        "fields": {"owner": "Support Operations", "cadence": "30 minutes for Sev-1"},
        "content": "For Sev-1 incidents on enterprise accounts, the customer must receive a named incident commander, first executive update within 30 minutes, hourly status update, and final RCA within five business days. Repeated failure modes require a reliability recovery planner case.",
    },
    {
        "id": "src-apex-risk-nimbuspay-renewal",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "risks",
        "source_type": "renewal_risk",
        "title": "Risk - NimbusPay Renewal Confidence",
        "fields": {"customer": "NimbusPay", "severity": "critical", "impact": "USD 2.1M ARR"},
        "content": "NimbusPay may downgrade or delay renewal if ApexCloud cannot present named reliability owners and milestone dates before July 2. Procurement is also comparing competitor pricing with a dedicated reliability pod.",
    },
    {
        "id": "src-apex-risk-orion-expansion",
        "account_id": APEX_ACCOUNT_ID,
        "collection": "risks",
        "source_type": "expansion_risk",
        "title": "Risk - OrionCRM Expansion Security Blocker",
        "fields": {"customer": "OrionCRM", "severity": "high", "impact": "USD 700K expansion"},
        "content": "OrionCRM expansion will remain blocked until security review receives SOC2 evidence, DR test proof, encryption summary, architecture diagram, and named SRE owner. Delay beyond July 10 risks moving expansion into next quarter.",
    },
]

APEX_MEMORY_CARDS = [
    {
        "id": "mem-apex-profile",
        "entity_type": "account",
        "entity_id": APEX_ACCOUNT_ID,
        "title": "ApexCloud Systems Company Profile",
        "memory_type": "profile",
        "summary": "ApexCloud Systems is a B2B cloud infrastructure SaaS company managing customer renewals, escalations, SLA credits, pricing approvals, and expansion reviews.",
        "confidence": 95,
        "metadata": {"category": "company_profile"},
    },
    {
        "id": "mem-apex-rule-red-renewal",
        "entity_type": "account",
        "entity_id": APEX_ACCOUNT_ID,
        "title": "Red Renewal Save Plan Rule",
        "memory_type": "rule",
        "summary": "Red-health enterprise renewals require a named save plan with executive owner, technical owner, customer impact, milestones, and evidence.",
        "confidence": 96,
        "metadata": {"category": "operating_rule"},
    },
    {
        "id": "mem-apex-rule-sla-credit",
        "entity_type": "account",
        "entity_id": APEX_ACCOUNT_ID,
        "title": "SLA Credit Separation Rule",
        "memory_type": "rule",
        "summary": "SLA credits must be separated from discretionary discounts and tied to documented SLA misses.",
        "confidence": 96,
        "metadata": {"category": "policy_rule"},
    },
    {
        "id": "mem-apex-episode-nimbuspay-latency",
        "entity_type": "account",
        "entity_id": APEX_ACCOUNT_ID,
        "title": "NimbusPay Latency Pattern",
        "memory_type": "episodic",
        "summary": "NimbusPay had repeated queue saturation and webhook retry incidents during settlement windows, damaging renewal confidence.",
        "confidence": 92,
        "metadata": {"category": "incident_memory"},
    },
]

APEX_CANDIDATES: list[dict] = []

APEX_DOCS = [
    {
        "id": entry["id"].replace("src-", "doc-", 1),
        "title": entry["title"],
        "source_type": entry["source_type"],
        "account_id": entry["account_id"],
        "content": entry["content"],
        "metadata": {"collection": entry["collection"], "fields": entry["fields"]},
    }
    for entry in APEX_SOURCE_ENTRIES
]

APEX_INTERACTIONS = {
    APEX_ACCOUNT_ID: "NimbusPay has a July 2 steering meeting after repeated latency incidents. The customer wants a named reliability plan, while procurement is asking about SLA credits and pricing concessions before renewal."
}

APEX_INTERACTION = APEX_INTERACTIONS[APEX_ACCOUNT_ID]
RISK_TREND = APEX_RISK_TREND
