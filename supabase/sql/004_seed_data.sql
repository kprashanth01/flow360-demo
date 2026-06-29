-- ApexCloud Systems source-data seed.
-- This is source/memory data only: no planner runs, recommendations, approvals, or outcomes.
-- For retrieval-ready chunks and embeddings, run:
--   python tools/seed_apex_clouds_sources.py --account-id <existing_apexcloud_account_id>

insert into accounts (id, name, segment, health, renewal_date, metadata)
values
  (
    'acct-apexcloud-systems-481406',
    'ApexCloud Systems',
    'B2B SaaS / Cloud Infrastructure',
    'watch',
    null,
    '{
      "company_type":"Cloud infrastructure SaaS",
      "primary_products":["Managed Kubernetes","Observability","Cloud cost governance","Premium support"],
      "domain":"saas_customer_success",
      "supports_candidates":false,
      "primary_user":"Customer Success Manager",
      "metrics":[
        {"label":"Source records","value":"19","delta":"CRM, meetings, emails, notes, docs, policies"},
        {"label":"At-risk ARR","value":"USD 5.8M","delta":"NimbusPay + MetroBank + OrionCRM"},
        {"label":"Pending approvals","value":"4","delta":"SLA credit, pricing, security, escalation"},
        {"label":"Memory confidence","value":"92%","delta":"source-backed"}
      ]
    }'::jsonb
  )
on conflict (id) do update set
  name = excluded.name,
  segment = excluded.segment,
  health = excluded.health,
  metadata = accounts.metadata || excluded.metadata,
  updated_at = now();

insert into documents (id, account_id, title, source_type, content, metadata)
values
  (
    'doc-seed-apex-crm-nimbuspay',
    'acct-apexcloud-systems-481406',
    'CRM Account Profile - NimbusPay',
    'crm_account_profile',
    'NimbusPay is an enterprise payments customer using ApexCloud managed Kubernetes and observability. Renewal date is September 20, 2026. USD 2.1M ARR is at risk after three June latency incidents. Executive sponsor Suhani Bansal wants a reliability plan before renewal negotiation.',
    '{"seed_batch":"apex-clouds-source-v1","collection":"crm"}'::jsonb
  ),
  (
    'doc-seed-apex-meeting-nimbuspay-renewal',
    'acct-apexcloud-systems-481406',
    'Meeting Notes - NimbusPay Renewal Recovery Call',
    'meeting',
    'Suhani said NimbusPay will not renew at the current tier unless ApexCloud presents a credible 30-day reliability recovery plan. Vikram asked for a technical RCA, named incident commander, queue saturation mitigation, and weekly progress checkpoint.',
    '{"seed_batch":"apex-clouds-source-v1","collection":"interactions"}'::jsonb
  ),
  (
    'doc-seed-apex-email-bluepeak-pricing',
    'acct-apexcloud-systems-481406',
    'Email Thread - BluePeak Pricing Exception',
    'email_thread',
    'BluePeak procurement requested final premium-support pricing by July 3 and asked whether ApexCloud can approve a 7 percent bridge discount. Revenue Operations needs business impact, expiration after two quarters, and confirmation that discount does not affect SLA credit rights.',
    '{"seed_batch":"apex-clouds-source-v1","collection":"interactions"}'::jsonb
  ),
  (
    'doc-seed-apex-policy-sla-credit',
    'acct-apexcloud-systems-481406',
    'Policy - Enterprise SLA Credit Approval',
    'policy',
    'SLA credits must be tied to documented SLA misses and cannot be bundled into discretionary discounts. Credits above USD 50K require Finance Director approval and evidence of incident date, SLA target, actual performance, and customer impact.',
    '{"seed_batch":"apex-clouds-source-v1","collection":"knowledge"}'::jsonb
  ),
  (
    'doc-seed-apex-risk-orion-expansion',
    'acct-apexcloud-systems-481406',
    'Risk - OrionCRM Expansion Security Blocker',
    'expansion_risk',
    'OrionCRM expansion will remain blocked until security review receives SOC2 evidence, DR test proof, encryption summary, architecture diagram, and named SRE owner. Delay beyond July 10 risks moving expansion into next quarter.',
    '{"seed_batch":"apex-clouds-source-v1","collection":"risks"}'::jsonb
  )
on conflict (id) do update set
  content = excluded.content,
  metadata = excluded.metadata;

insert into memory_cards (id, entity_type, entity_id, title, memory_type, summary, confidence, metadata)
values
  ('mem-apex-profile', 'account', 'acct-apexcloud-systems-481406', 'ApexCloud Systems Company Profile', 'profile', 'ApexCloud Systems is a B2B cloud infrastructure SaaS company managing customer renewals, escalations, SLA credits, pricing approvals, and expansion reviews.', 95, '{"seed_batch":"apex-clouds-source-v1","category":"company_profile"}'::jsonb),
  ('mem-apex-rule-red-renewal', 'account', 'acct-apexcloud-systems-481406', 'Red Renewal Save Plan Rule', 'rule', 'Red-health enterprise renewals require a named save plan with executive owner, technical owner, customer impact, milestones, and evidence.', 96, '{"seed_batch":"apex-clouds-source-v1","category":"operating_rule"}'::jsonb),
  ('mem-apex-rule-sla-credit', 'account', 'acct-apexcloud-systems-481406', 'SLA Credit Separation Rule', 'rule', 'SLA credits must be separated from discretionary discounts and tied to documented SLA misses.', 96, '{"seed_batch":"apex-clouds-source-v1","category":"policy_rule"}'::jsonb)
on conflict (id) do update set
  summary = excluded.summary,
  confidence = excluded.confidence,
  metadata = excluded.metadata,
  updated_at = now();
