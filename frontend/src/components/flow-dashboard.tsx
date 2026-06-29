"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BadgeCheck,
  Brain,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronRight,
  Database,
  FileText,
  History,
  Loader2,
  MessageSquare,
  Network,
  LogIn,
  Send,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

import {
  askMemory,
  createWorkspaceItem,
  deleteWorkspaceItem,
  getPlannerRuns,
  getWorkspaceData,
  getDashboardState,
  loginCompany,
  reviewRecommendation,
  runPlanner,
  saveBlueprintConfiguration,
  saveBusinessProfile,
  signupCompany,
  updateWorkspaceItem,
  uploadDocument,
} from "@/lib/api";
import { emptyDashboardState, emptyRecommendation } from "@/lib/empty-state";
import type {
  AgentRunResult,
  AuthSession,
  BlueprintConfigurationPayload,
  DashboardState,
  MemoryQueryResponse,
  PlannerRunCase,
  Recommendation,
  WorkspaceData,
} from "@/lib/types";

type ActiveView = "command" | "history" | "blueprint" | "intake" | "data" | "memory" | "trace";

const navItems: Array<{ id: ActiveView; label: string; icon: typeof BriefcaseBusiness }> = [
  { id: "command", label: "Command", icon: BriefcaseBusiness },
  { id: "history", label: "History", icon: History },
  { id: "blueprint", label: "Blueprint", icon: Building2 },
  { id: "intake", label: "Intake", icon: Upload },
  { id: "data", label: "Data", icon: FileText },
  { id: "memory", label: "Memory", icon: Database },
  { id: "trace", label: "Trace", icon: Activity },
];

const priorityClass: Record<Recommendation["priority"], string> = {
  critical: "bg-rose-100 text-rose-700 border-rose-200",
  high: "bg-amber-100 text-amber-700 border-amber-200",
  medium: "bg-sky-100 text-sky-700 border-sky-200",
  low: "bg-slate-100 text-slate-700 border-slate-200",
};

const statusClass: Record<Recommendation["status"], string> = {
  pending: "border-slate-200 bg-slate-50 text-slate-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-rose-200 bg-rose-50 text-rose-700",
  completed: "border-indigo-200 bg-indigo-50 text-indigo-700",
};

const decisionSignals = [
  ["Interactions", "Meeting notes, CFO email, CRM updates"],
  ["Knowledge", "Playbooks, credentialing policy, rate card"],
  ["Memory", "Renewal risk, May SLA incident, stakeholder map"],
];

const memoryTypeStyle = {
  profile: "border-indigo-200 bg-indigo-50 text-indigo-800",
  rule: "border-emerald-200 bg-emerald-50 text-emerald-800",
  episodic: "border-amber-200 bg-amber-50 text-amber-800",
  raw: "border-slate-200 bg-slate-50 text-slate-800",
  semantic: "border-cyan-200 bg-cyan-50 text-cyan-800",
} as const;

const SESSION_KEY = "flow360-company-session";

const workspaceSections = [
  {
    kind: "roles",
    title: "Users / Roles",
    description: "Internal roles that act on recommendations.",
    fields: ["name", "responsibilities", "can_approve", "escalation_authority"],
  },
  {
    kind: "contacts",
    title: "Stakeholders / Contacts",
    description: "Customer or business-side contacts that influence decisions.",
    fields: ["name", "role", "influence", "sentiment", "notes"],
  },
  {
    kind: "job_reqs",
    title: "Work Items / Opportunities",
    description: "Open tasks, requirements, opportunities, or operational goals.",
    fields: ["title", "openings", "start_date", "urgency", "status", "notes"],
  },
  {
    kind: "candidates",
    title: "Resources / Candidates",
    description: "People, assets, resources, or options considered by the workflow.",
    fields: ["name", "role", "availability_date", "compliance_status", "rate_variance_percent", "notes"],
  },
  {
    kind: "business_rules",
    title: "Operating Rules",
    description: "Approval, escalation, SLA, compliance, and decision rules.",
    fields: ["name", "domain", "rule_type", "condition", "action", "severity"],
  },
  {
    kind: "documents",
    title: "Policies / Playbooks / Evidence",
    description: "Long-form context indexed for retrieval.",
    fields: ["title", "source_type", "content"],
  },
  {
    kind: "interactions",
    title: "Current Problems / Interactions",
    description: "Meeting notes, CRM notes, emails, tickets, and live situations.",
    fields: ["title", "source_type", "content", "notes"],
  },
  {
    kind: "metrics",
    title: "Metrics",
    description: "Business signals used to explain risk and outcomes.",
    fields: ["label", "value", "delta", "why_it_matters"],
  },
  {
    kind: "memory_cards",
    title: "Memory Cards",
    description: "Stable facts, lessons, preferences, and approved context.",
    fields: ["title", "memory_type", "summary", "confidence"],
  },
] as const;

type DomainBlueprint = {
  id: string;
  name: string;
  summary: string;
  config: Omit<BlueprintConfigurationPayload, "account_name">;
};

const domainBlueprints: DomainBlueprint[] = [
  {
    id: "saas-customer-success",
    name: "SaaS Customer Success",
    summary: "Renewal saves, product adoption, support escalations, stakeholder alignment, and QBR follow-through.",
    config: {
      blueprint_id: "saas-customer-success",
      segment: "B2B SaaS / Customer Success",
      primary_user: "Customer Success Manager",
      description: "Recurring-revenue customer success motion across renewals, support escalations, product adoption, and expansion readiness.",
      needs_candidate_workflow: false,
      source_types: ["CRM notes", "Support tickets", "Customer escalation emails", "QBR notes", "Renewal forecast", "Security review notes"],
      memory_types: ["Account profile memory", "Stakeholder preference memory", "Incident history memory", "Commercial approval memory", "Product adoption memory"],
      roles: [
        {
          name: "Customer Success Manager",
          responsibilities: "Own customer health, renewal risk, executive communication, and recommendation follow-through.",
          can_approve: true,
          escalation_authority: true,
        },
        {
          name: "Technical Account Manager",
          responsibilities: "Own RCA quality, technical remediation plans, and customer-facing reliability evidence.",
          can_approve: true,
          escalation_authority: true,
        },
        {
          name: "Renewal Manager",
          responsibilities: "Approve commercial recovery steps, renewal-risk actions, and SLA-credit routing.",
          can_approve: true,
          escalation_authority: false,
        },
      ],
      business_rules: [
        {
          name: "Renewal Risk Escalation",
          domain: "Customer Success",
          rule_type: "escalation",
          condition: "renewal is within 60 days and health is at risk",
          action: "create a renewal recovery planner case and assign CSM ownership",
          severity: "high",
        },
        {
          name: "SLA Credit Approval",
          domain: "Commercial",
          rule_type: "approval",
          condition: "recommendation includes customer credit or commercial exception",
          action: "route to Renewal Manager or Finance before customer commitment",
          severity: "high",
        },
        {
          name: "Sev-1 Executive RCA",
          domain: "Reliability",
          rule_type: "operating_rule",
          condition: "customer has repeated Sev-1 incidents",
          action: "produce executive-ready RCA and recurrence prevention plan",
          severity: "critical",
        },
      ],
      recommendation_categories: ["Renewal save", "Support escalation", "Executive follow-up", "SLA recovery", "Adoption push", "Expansion readiness"],
      success_metrics: [
        { label: "At-risk ARR", value: "Baseline needed", delta: "Track by renewal case", why_it_matters: "Quantifies commercial exposure." },
        { label: "Open P1/P2 tickets", value: "Baseline needed", delta: "Trend weekly", why_it_matters: "Shows service pressure behind customer health." },
        { label: "NRR forecast", value: "Baseline needed", delta: "Compare to plan", why_it_matters: "Connects actions to revenue retention." },
      ],
      agents_enabled: ["Retrieval Agent", "Risk Analyst", "Recommendation Agent", "Memory Agent", "Human Review Agent"],
    },
  },
  {
    id: "healthcare-staffing",
    name: "Healthcare Staffing",
    summary: "Urgent hiring, candidate clearance, credentialing, rate approvals, and replacement guarantees.",
    config: {
      blueprint_id: "healthcare-staffing",
      segment: "Healthcare Staffing",
      primary_user: "Account Manager",
      description: "Staffing operations for urgent healthcare placements, credentialing blockers, candidate readiness, and client approval workflows.",
      needs_candidate_workflow: true,
      source_types: ["Job requisitions", "Candidate profiles", "Credentialing checklist", "Client emails", "Rate card", "Shift schedule"],
      memory_types: ["Facility preference memory", "Credentialing history memory", "Candidate fit memory", "Rate approval memory"],
      roles: [
        { name: "Account Manager", responsibilities: "Own client communication, shortlist quality, and submission timing.", can_approve: true, escalation_authority: true },
        { name: "Credentialing Lead", responsibilities: "Verify compliance blockers before candidate presentation.", can_approve: true, escalation_authority: true },
        { name: "Recruiting Lead", responsibilities: "Own candidate availability, backup options, and replacement coverage.", can_approve: false, escalation_authority: false },
      ],
      business_rules: [
        { name: "Credentialing Before Submission", domain: "Compliance", rule_type: "approval", condition: "candidate has unresolved license or attestation item", action: "mark conditional and escalate to Credentialing Lead", severity: "critical" },
        { name: "Premium Rate Approval", domain: "Commercial", rule_type: "approval", condition: "rate variance exceeds approved card", action: "route cost-risk justification before submission", severity: "high" },
      ],
      recommendation_categories: ["Candidate clearance", "Shortlist generation", "Rate approval", "Client escalation", "Replacement coverage"],
      success_metrics: [
        { label: "Time to shortlist", value: "Baseline needed", delta: "Track by req", why_it_matters: "Measures speed against urgent starts." },
        { label: "Credentialing blockers", value: "Baseline needed", delta: "Reduce before submission", why_it_matters: "Prevents delayed starts." },
      ],
      agents_enabled: ["Retrieval Agent", "Compliance Analyst", "Candidate Matcher", "Recommendation Agent", "Memory Agent"],
    },
  },
  {
    id: "energy-field-service",
    name: "Energy Field Service",
    summary: "Outage response, technician dispatch, safety compliance, maintenance SLAs, and seasonal risk.",
    config: {
      blueprint_id: "energy-field-service",
      segment: "Energy Field Service",
      primary_user: "Field Operations Manager",
      description: "Dispatch and reliability workflow for outage response, technician readiness, safety compliance, and maintenance SLA recovery.",
      needs_candidate_workflow: false,
      source_types: ["Outage tickets", "Technician rosters", "Safety reports", "Maintenance logs", "Weather alerts", "Asset telemetry"],
      memory_types: ["Asset history memory", "Technician skill memory", "Safety constraint memory", "Regional risk memory"],
      roles: [
        { name: "Field Operations Manager", responsibilities: "Prioritize dispatch, SLA risk, and field execution.", can_approve: true, escalation_authority: true },
        { name: "Safety Lead", responsibilities: "Approve work requiring safety review or compliance exceptions.", can_approve: true, escalation_authority: true },
        { name: "Maintenance Planner", responsibilities: "Coordinate preventive maintenance and parts readiness.", can_approve: false, escalation_authority: false },
      ],
      business_rules: [
        { name: "Safety Hold", domain: "Safety", rule_type: "approval", condition: "work order has unresolved safety risk", action: "block dispatch until Safety Lead approval", severity: "critical" },
        { name: "Outage SLA Escalation", domain: "Operations", rule_type: "escalation", condition: "outage exceeds SLA threshold", action: "route to Field Operations Manager and assign priority crew", severity: "high" },
      ],
      recommendation_categories: ["Dispatch priority", "Safety escalation", "Maintenance recovery", "Parts readiness", "SLA recovery"],
      success_metrics: [
        { label: "Mean time to restore", value: "Baseline needed", delta: "Trend by region", why_it_matters: "Measures outage response quality." },
        { label: "Safety holds", value: "Baseline needed", delta: "Resolve before dispatch", why_it_matters: "Prevents unsafe execution." },
      ],
      agents_enabled: ["Retrieval Agent", "Safety Analyst", "Dispatch Planner", "Recommendation Agent", "Memory Agent"],
    },
  },
  {
    id: "cold-chain-logistics",
    name: "Cold-Chain Logistics",
    summary: "Temperature-controlled shipments, route risk, SLA recovery, compliance documentation, and exception response.",
    config: {
      blueprint_id: "cold-chain-logistics",
      segment: "B2B Logistics / Cold Chain",
      primary_user: "Customer Success Manager",
      description: "Temperature-controlled medicine shipments for hospitals, pharma distributors, and diagnostic labs.",
      needs_candidate_workflow: false,
      source_types: ["CRM notes", "Temperature excursion reports", "Route telemetry", "SLA reports", "Compliance documents", "Customer escalation emails"],
      memory_types: ["Account profile memory", "Route incident memory", "Stakeholder preference memory", "Compliance requirement memory"],
      roles: [
        { name: "Customer Success Manager", responsibilities: "Own customer communication, recovery planning, and executive follow-through.", can_approve: true, escalation_authority: true },
        { name: "Logistics Operations Lead", responsibilities: "Own route exception response, carrier coordination, and recovery execution.", can_approve: true, escalation_authority: true },
        { name: "Compliance Lead", responsibilities: "Approve regulated shipment exceptions and documentation quality.", can_approve: true, escalation_authority: false },
      ],
      business_rules: [
        { name: "Temperature Excursion Escalation", domain: "Compliance", rule_type: "escalation", condition: "shipment exceeds approved temperature range", action: "open recovery case and notify Compliance Lead", severity: "critical" },
        { name: "SLA Recovery Approval", domain: "Commercial", rule_type: "approval", condition: "recommendation includes SLA credit or recovery concession", action: "route for operations and commercial approval", severity: "high" },
      ],
      recommendation_categories: ["SLA recovery action", "Route exception response", "Compliance documentation", "Customer escalation", "Carrier follow-up"],
      success_metrics: [
        { label: "Temperature compliance", value: "Baseline needed", delta: "Improve by lane", why_it_matters: "Measures regulated delivery quality." },
        { label: "SLA breach risk", value: "Baseline needed", delta: "Track by customer", why_it_matters: "Quantifies customer and commercial exposure." },
      ],
      agents_enabled: ["Retrieval Agent", "SLA Compliance Analyst", "Route Risk Agent", "Recommendation Agent", "Memory Agent"],
    },
  },
];

function splitLines(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatRoles(roles: BlueprintConfigurationPayload["roles"]) {
  return roles
    .map((role) =>
      [
        role.name,
        role.responsibilities,
        role.can_approve ? "yes" : "no",
        role.escalation_authority ? "yes" : "no",
      ].join(" | "),
    )
    .join("\n");
}

function parseRoles(value: string): BlueprintConfigurationPayload["roles"] {
  return splitLines(value).map((line) => {
    const [name = "", responsibilities = "", canApprove = "no", escalationAuthority = "no"] = line.split("|").map((part) => part.trim());
    return {
      name,
      responsibilities,
      can_approve: canApprove.toLowerCase().startsWith("y"),
      escalation_authority: escalationAuthority.toLowerCase().startsWith("y"),
    };
  });
}

function formatRules(rules: BlueprintConfigurationPayload["business_rules"]) {
  return rules
    .map((rule) =>
      [rule.name, rule.domain, rule.rule_type, rule.condition, rule.action, rule.severity].join(" | "),
    )
    .join("\n");
}

function parseRules(value: string): BlueprintConfigurationPayload["business_rules"] {
  return splitLines(value).map((line) => {
    const [name = "", domain = "", ruleType = "operating_rule", condition = "", action = "", severity = "medium"] = line
      .split("|")
      .map((part) => part.trim());
    return { name, domain, rule_type: ruleType, condition, action, severity };
  });
}

function formatMetrics(metrics: BlueprintConfigurationPayload["success_metrics"]) {
  return metrics
    .map((metric) => [metric.label, metric.value, metric.delta, metric.why_it_matters].join(" | "))
    .join("\n");
}

function parseMetrics(value: string): BlueprintConfigurationPayload["success_metrics"] {
  return splitLines(value).map((line) => {
    const [label = "", value = "", delta = "", why = ""] = line.split("|").map((part) => part.trim());
    return { label, value, delta, why_it_matters: why };
  });
}

export function FlowDashboard() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [state, setState] = useState<DashboardState>(emptyDashboardState);
  const [run, setRun] = useState<AgentRunResult | null>(null);
  const [selected, setSelected] = useState<Recommendation>(emptyRecommendation);
  const [interaction, setInteraction] = useState(emptyDashboardState.initialInteraction);
  const [activeView, setActiveView] = useState<ActiveView>("command");
  const [isRunning, setIsRunning] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("Upload file");
  const [memoryQuestion, setMemoryQuestion] = useState(
    "What should I remember before approving the selected next best action?",
  );
  const [memoryResponse, setMemoryResponse] = useState<MemoryQueryResponse | null>(null);
  const [isAskingMemory, setIsAskingMemory] = useState(false);
  const [businessProfile, setBusinessProfile] = useState("");
  const [profileStatus, setProfileStatus] = useState("Not stored");
  const [workspaceData, setWorkspaceData] = useState<WorkspaceData>({});
  const [workspaceForms, setWorkspaceForms] = useState<Record<string, Record<string, string>>>({});
  const [editingItems, setEditingItems] = useState<Record<string, string>>({});
  const [dataStatus, setDataStatus] = useState("");
  const [plannerRuns, setPlannerRuns] = useState<PlannerRunCase[]>([]);
  const [selectedRunId, setSelectedRunId] = useState("");
  const [selectedBlueprintId, setSelectedBlueprintId] = useState(domainBlueprints[0].id);
  const [blueprintDraft, setBlueprintDraft] = useState<BlueprintConfigurationPayload>({
    account_name: "",
    ...domainBlueprints[0].config,
  });
  const [blueprintStatus, setBlueprintStatus] = useState("Not stored");
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [authForm, setAuthForm] = useState({
    company_name: "",
    industry: "",
    email: "",
    password: "",
  });
  const [authError, setAuthError] = useState("");
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(SESSION_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as AuthSession;
        if (parsed.access_token && parsed.account?.id) {
          setSession(parsed);
        } else {
          window.localStorage.removeItem(SESSION_KEY);
        }
      } catch {
        window.localStorage.removeItem(SESSION_KEY);
      }
    }
  }, []);

  useEffect(() => {
    if (!session?.access_token) return;
    getDashboardState(session.access_token).then((data) => {
      const nextState = { ...data, account: data.account.id ? data.account : session.account };
      setState(nextState);
      if (data.recommendations.length > 0) {
        setSelected(data.recommendations[0]);
      } else {
        setSelected(emptyRecommendation);
      }
      setInteraction(data.initialInteraction);
    });
    refreshWorkspaceData(session.access_token);
    refreshPlannerRuns(session.access_token);
  }, [session]);

  useEffect(() => {
    const blueprint = domainBlueprints.find((item) => item.id === selectedBlueprintId) ?? domainBlueprints[0];
    setBlueprintDraft((current) => ({
      account_name: current.account_name || session?.account.name || "",
      ...blueprint.config,
    }));
    setBlueprintStatus("Not stored");
  }, [selectedBlueprintId, session?.account.name]);

  const rawRecommendations = plannerRuns.length
    ? plannerRuns.flatMap((plannerRun) => plannerRun.recommendations)
    : run?.recommendations.length
      ? run.recommendations
      : state.recommendations;
  const recommendations = useMemo(() => {
    const seen = new Set<string>();
    return rawRecommendations
      .filter((item) => {
        const key = `${item.title}-${item.action}`.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 8);
  }, [rawRecommendations]);
  const selectedPlannerRun = useMemo(
    () => plannerRuns.find((plannerRun) => plannerRun.id === selectedRunId) ?? plannerRuns[0],
    [plannerRuns, selectedRunId],
  );
  const selectedBlueprint = useMemo(
    () => domainBlueprints.find((item) => item.id === selectedBlueprintId) ?? domainBlueprints[0],
    [selectedBlueprintId],
  );
  const displayAccount = session ? (state.account.id ? state.account : session.account) : state.account;
  const trace = selectedPlannerRun?.agent_trace?.length ? selectedPlannerRun.agent_trace : run?.agent_trace ?? [];
  const analysis = run?.analysis ?? {};

  const sourceCount = useMemo(() => {
    const ids = new Set(recommendations.flatMap((item) => item.evidence.map((evidence) => evidence.source_id)));
    return ids.size;
  }, [recommendations]);

  const visibleRecommendations = activeView === "command" ? recommendations.slice(0, 5) : recommendations;
  const selectedConfidence = selected.id && selected.confidence > 0 ? selected.confidence : 0;
  const displayMemory = useMemo(() => {
    const rank = { profile: 0, rule: 1, episodic: 2, semantic: 3, raw: 4 };
    const seen = new Set<string>();
    return [...state.memory]
      .sort((a, b) => rank[a.memory_type] - rank[b.memory_type])
      .filter((item) => {
        const normalizedTitle = item.title === "Human Review Feedback" ? item.title : `${item.memory_type}-${item.title}`;
        if (seen.has(normalizedTitle)) return false;
        seen.add(normalizedTitle);
        return true;
      });
  }, [state.memory]);

  async function handleRunPlanner() {
    if (!session?.access_token) return;
    setIsRunning(true);
    try {
      const result = await runPlanner(interaction.trim(), session.access_token);
      setRun(result);
      if (result.recommendations.length > 0) {
        setSelected(result.recommendations[0]);
      }
      setSelectedRunId(result.run_id);
      await refreshPlannerRuns(session.access_token);
      const data = await getDashboardState(session.access_token);
      setState(data);
      setActiveView("command");
    } finally {
      setIsRunning(false);
    }
  }

  async function handleReview(decision: "approved" | "rejected") {
    if (!selected.id || selected.status !== "pending" || !session?.access_token) return;
    try {
      await reviewRecommendation(selected.id, decision, session.access_token);
    } catch {
      return;
    }
    const update = (item: Recommendation) => (item.id === selected.id ? { ...item, status: decision } : item);
    const feedbackMemory = {
      id: `mem-feedback-${selected.id}`,
      entity_type: "account",
      entity_id: selected.account_id,
      title: "Human Review Feedback",
      memory_type: "episodic" as const,
      summary: `${decision === "approved" ? "Approved" : "Rejected"} recommendation '${selected.title}' during human review.`,
      confidence: 93,
      updated_at: new Date().toISOString(),
    };
    setSelected((current) => ({ ...current, status: decision }));
    setRun((current) =>
      current ? { ...current, recommendations: current.recommendations.map(update) } : current,
    );
    setState((current) => ({
      ...current,
      recommendations: current.recommendations.map(update),
      memory: [feedbackMemory, ...current.memory.filter((item) => item.id !== feedbackMemory.id)],
    }));
    await refreshPlannerRuns(session.access_token);
  }

  async function handleUpload(file?: File) {
    if (!file || !session?.access_token) return;
    setUploadStatus("Uploading");
    try {
      const result = await uploadDocument(file, session.access_token);
      setUploadStatus(`${result.chunks_created ?? 0} chunks indexed`);
    } catch {
      setUploadStatus("Backend offline");
    }
  }

  async function handleAskMemory() {
    if (!memoryQuestion.trim() || !session?.access_token) return;
    setIsAskingMemory(true);
    const response = await askMemory(memoryQuestion, session.access_token);
    setMemoryResponse(response);
    setIsAskingMemory(false);
  }

  async function handleSaveBusinessProfile() {
    if (!session?.access_token || !businessProfile.trim()) return;
    setProfileStatus("Storing");
    try {
      await saveBusinessProfile(businessProfile, session.access_token);
      const data = await getDashboardState(session.access_token);
      setState({ ...data, account: data.account.id ? data.account : session.account });
      setProfileStatus("Stored in memory and evidence");
      await refreshWorkspaceData(session.access_token);
    } catch {
      setProfileStatus("Save failed");
    }
  }

  async function handleSaveBlueprintConfiguration() {
    if (!session?.access_token) return;
    setBlueprintStatus("Storing");
    try {
      await saveBlueprintConfiguration(blueprintDraft, session.access_token);
      const data = await getDashboardState(session.access_token);
      setState({ ...data, account: data.account.id ? data.account : session.account });
      await refreshWorkspaceData(session.access_token);
      setBlueprintStatus("Stored to DB");
    } catch {
      setBlueprintStatus("Could not store");
    }
  }

  async function refreshWorkspaceData(accessToken = session?.access_token) {
    if (!accessToken) return;
    const data = await getWorkspaceData(accessToken);
    setWorkspaceData(data);
  }

  async function refreshPlannerRuns(accessToken = session?.access_token) {
    if (!accessToken) return;
    try {
      const runs = await getPlannerRuns(accessToken);
      setPlannerRuns(runs);
      const activeRun = runs.find((plannerRun) => plannerRun.id === selectedRunId) ?? runs[0];
      if (activeRun) {
        setSelectedRunId(activeRun.id);
        if (!selected.id || !activeRun.recommendations.some((item) => item.id === selected.id)) {
          setSelected(activeRun.recommendations[0] ?? emptyRecommendation);
        }
      } else {
        setSelectedRunId("");
      }
    } catch {
      setPlannerRuns([]);
    }
  }

  function updateWorkspaceForm(kind: string, field: string, value: string) {
    setWorkspaceForms((current) => ({
      ...current,
      [kind]: {
        ...(current[kind] ?? {}),
        [field]: value,
      },
    }));
  }

  async function handleSaveWorkspaceItem(kind: string) {
    if (!session?.access_token) return;
    const form = workspaceForms[kind] ?? {};
    if (!Object.values(form).some((value) => String(value).trim())) return;
    setDataStatus("Saving");
    const editingId = editingItems[kind];
    if (editingId) {
      await updateWorkspaceItem(kind, editingId, form, session.access_token);
    } else {
      await createWorkspaceItem(kind, form, session.access_token);
    }
    setWorkspaceForms((current) => ({ ...current, [kind]: {} }));
    setEditingItems((current) => {
      const next = { ...current };
      delete next[kind];
      return next;
    });
    await refreshWorkspaceData(session.access_token);
    const data = await getDashboardState(session.access_token);
    setState(data);
    setDataStatus("Saved");
  }

  function handleEditWorkspaceItem(kind: string, item: Record<string, unknown>) {
    const metadata = (item.metadata ?? {}) as Record<string, unknown>;
    const form = Object.fromEntries(
      Object.entries({ ...metadata, ...item }).map(([key, value]) => [key, value == null ? "" : String(value)]),
    );
    setWorkspaceForms((current) => ({ ...current, [kind]: form }));
    setEditingItems((current) => ({ ...current, [kind]: String(item.id ?? "") }));
  }

  async function handleDeleteWorkspaceItem(kind: string, id: string) {
    if (!session?.access_token || !id) return;
    setDataStatus("Deleting");
    await deleteWorkspaceItem(kind, id, session.access_token);
    await refreshWorkspaceData(session.access_token);
    const data = await getDashboardState(session.access_token);
    setState(data);
    setDataStatus("Deleted");
  }

  function fieldLabel(field: string) {
    return field.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function itemTitle(item: Record<string, unknown>) {
    return String(item.title ?? item.name ?? item.label ?? item.id ?? "Untitled");
  }

  function itemDetail(item: Record<string, unknown>) {
    const metadata = (item.metadata ?? {}) as Record<string, unknown>;
    return String(
      item.summary ??
        item.content ??
        item.action ??
        item.responsibilities ??
        item.role ??
        item.source_type ??
        metadata.notes ??
        metadata.value ??
        "",
    );
  }

  async function handleAuthSubmit() {
    setAuthError("");
    setIsAuthenticating(true);
    try {
      const nextSession =
        authMode === "signup"
          ? await signupCompany(authForm)
          : await loginCompany({ email: authForm.email, password: authForm.password });
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      setSession(nextSession);
      const data = await getDashboardState(nextSession.access_token);
      const nextState = { ...data, account: data.account.id ? data.account : nextSession.account };
      setState(nextState);
      setSelected(data.recommendations[0] ?? emptyRecommendation);
      await refreshWorkspaceData(nextSession.access_token);
      await refreshPlannerRuns(nextSession.access_token);
      setInteraction("");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setIsAuthenticating(false);
    }
  }

  function handleLogout() {
    window.localStorage.removeItem(SESSION_KEY);
    setSession(null);
    setState(emptyDashboardState);
    setRun(null);
    setPlannerRuns([]);
    setSelectedRunId("");
    setSelected(emptyRecommendation);
    setInteraction("");
    setMemoryResponse(null);
    setActiveView("command");
  }

  function recommendationInbox(title = "Recommendation Inbox") {
    const runsWithActions = plannerRuns.filter((plannerRun) => plannerRun.recommendations.length > 0);
    const shownRuns = activeView === "command" ? runsWithActions.slice(0, 6) : runsWithActions;
    const totalActions = runsWithActions.reduce((total, plannerRun) => total + plannerRun.recommendations.length, 0);

    return (
      <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-normal">{title}</h2>
            <p className="text-sm text-black/55">
              {runsWithActions.length
                ? `${shownRuns.length} cases with ${totalActions} generated actions`
                : activeView === "command"
                  ? `${visibleRecommendations.length} shown from ${recommendations.length} ranked actions`
                  : `${recommendations.length} ranked actions from ${sourceCount} evidence sources`}
            </p>
          </div>
          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            Human review required
          </span>
        </div>

        <div className="mt-4 space-y-4">
          {shownRuns.length === 0 && visibleRecommendations.length === 0 && (
            <div className="rounded-md border border-dashed border-black/12 bg-[#fbfaf8] p-4 text-sm leading-6 text-black/55">
              No recommendations yet. Add approved business context in Intake, then run the planner.
            </div>
          )}
          {(shownRuns.length ? shownRuns : []).map((plannerRun) => (
            <div key={plannerRun.id} className="rounded-md border border-black/10 bg-[#fbfaf8] p-3">
              <button
                onClick={() => {
                  setSelectedRunId(plannerRun.id);
                  setSelected(plannerRun.recommendations[0] ?? emptyRecommendation);
                }}
                className="flex w-full items-start justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <h3 className="break-words text-sm font-semibold [overflow-wrap:anywhere]">{plannerRun.title}</h3>
                  <p className="mt-1 text-xs text-black/45">
                    {plannerRun.created_at ? new Date(plannerRun.created_at).toLocaleString() : "No timestamp"} - {plannerRun.status}
                  </p>
                </div>
                <span className="shrink-0 rounded-md bg-white px-2 py-1 text-xs font-semibold text-black/58 ring-1 ring-black/8">
                  {plannerRun.recommendations.length} actions
                </span>
              </button>
              <div className="mt-3 divide-y divide-black/8">
                {plannerRun.recommendations.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedRunId(plannerRun.id);
                      setSelected(item);
                    }}
                    className={`grid w-full gap-3 py-3 text-left transition sm:grid-cols-[1fr_24px] sm:items-center ${
                      selected.id === item.id ? "bg-indigo-50/80 px-3" : "hover:bg-black/[0.025]"
                    }`}
                  >
                    <div>
                      <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                        <h4 className="max-w-full break-words font-semibold leading-6 tracking-normal text-black [overflow-wrap:anywhere]">
                          {item.title}
                        </h4>
                        <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${priorityClass[item.priority]}`}>
                          {item.priority}
                        </span>
                        <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${statusClass[item.status]}`}>
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 max-w-full break-words text-sm leading-6 text-black/58 [overflow-wrap:anywhere]">
                        {item.action}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md bg-white px-2 py-1 font-medium text-black/58 ring-1 ring-black/8">
                          {item.owner_role}
                        </span>
                        <span className="rounded-md bg-white px-2 py-1 font-semibold text-black ring-1 ring-black/8">
                          {item.due_date}
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={18} className="hidden text-black/38 md:block" />
                  </button>
                ))}
              </div>
            </div>
          ))}
          {shownRuns.length === 0 &&
            visibleRecommendations.map((item) => (
              <button
                key={item.id}
                onClick={() => setSelected(item)}
                className={`grid w-full gap-3 rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-left transition sm:grid-cols-[1fr_24px] sm:items-center ${
                  selected.id === item.id ? "bg-indigo-50/80" : "hover:bg-black/[0.025]"
                }`}
              >
                <div>
                  <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <h3 className="max-w-full break-words font-semibold leading-6 tracking-normal text-black [overflow-wrap:anywhere]">
                      {item.title}
                    </h3>
                    <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${priorityClass[item.priority]}`}>
                      {item.priority}
                    </span>
                    <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${statusClass[item.status]}`}>
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 max-w-full break-words text-sm leading-6 text-black/58 [overflow-wrap:anywhere]">
                    {item.action}
                  </p>
                </div>
                <ChevronRight size={18} className="hidden text-black/38 md:block" />
              </button>
            ))}
        </div>
      </section>
    );
  }

  function selectedAction() {
    return (
      <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase text-black/45">Selected Action</p>
            <h2 className="mt-2 max-w-full break-words text-xl font-semibold tracking-normal [overflow-wrap:anywhere]">
              {selected.title}
            </h2>
            <span className={`mt-3 inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${statusClass[selected.status]}`}>
              {selected.status === "pending" ? "Pending human review" : `Marked ${selected.status}`}
            </span>
          </div>
          <span className="rounded-md bg-black px-3 py-1 text-sm font-semibold text-white">{selectedConfidence}%</span>
        </div>
        <p className="mt-4 text-sm leading-6 text-black/64">{selected.rationale}</p>
        <div className="mt-4 grid gap-2 text-sm">
          <div className="flex items-center justify-between rounded-md bg-[#f7f6f3] px-3 py-2">
            <span className="text-black/48">Owner</span>
            <span className="font-medium">{selected.owner_role}</span>
          </div>
          <div className="flex items-center justify-between rounded-md bg-[#f7f6f3] px-3 py-2">
            <span className="text-black/48">Due</span>
            <span className="font-medium">{selected.due_date}</span>
          </div>
          <div className="rounded-md bg-[#f7f6f3] px-3 py-2">
            <span className="text-black/48">Metric</span>
            <p className="mt-1 font-medium">{selected.business_metric}</p>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            onClick={() => handleReview("approved")}
            disabled={!selected.id || selected.status !== "pending"}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-emerald-600 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-black/20"
          >
            <Check size={16} />
            {selected.status === "approved" ? "Approved" : "Approve"}
          </button>
          <button
            onClick={() => handleReview("rejected")}
            disabled={!selected.id || selected.status !== "pending"}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md border border-black/10 text-sm font-semibold transition hover:bg-black/5 disabled:cursor-not-allowed disabled:text-black/35"
          >
            <X size={16} />
            {selected.status === "rejected" ? "Rejected" : "Reject"}
          </button>
        </div>
      </section>
    );
  }

  function agentDecisionFlow() {
    return (
      <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Network size={18} className="text-indigo-600" />
          <h2 className="text-lg font-semibold tracking-normal">Agent Decision Flow</h2>
        </div>
        <div className="mt-4 rounded-lg border border-black/10 bg-[#111111] p-4 text-white">
          <div className="grid gap-3">
            {decisionSignals.map(([label, text]) => (
              <div key={label} className="rounded-md border border-white/10 bg-white/[0.06] p-3">
                <p className="text-xs font-semibold uppercase text-cyan-300">{label}</p>
                <p className="mt-1 text-sm leading-5 text-white/72">{text}</p>
              </div>
            ))}
          </div>
          <div className="my-4 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" />
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <span className="rounded-md bg-rose-500/14 px-2 py-2 font-semibold text-rose-100">Risk</span>
            <span className="rounded-md bg-indigo-500/18 px-2 py-2 font-semibold text-indigo-100">Reason</span>
            <span className="rounded-md bg-emerald-500/16 px-2 py-2 font-semibold text-emerald-100">Action</span>
          </div>
        </div>
      </section>
    );
  }

  function commandView() {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {state.metrics.map((metric) => (
            <div key={metric.label} className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase text-black/45">{metric.label}</p>
              <p className="mt-3 text-2xl font-semibold tracking-normal">{metric.value}</p>
              <p className="mt-1 text-xs text-black/48">{metric.delta}</p>
            </div>
          ))}
          {state.metrics.length === 0 && (
            <div className="rounded-lg border border-dashed border-black/12 bg-white p-4 text-sm leading-6 text-black/55 shadow-sm md:col-span-2 xl:col-span-4">
              This company has no metrics yet. Approved context and planner runs will populate the workspace.
            </div>
          )}
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          {recommendationInbox("Top Actions")}
          <aside className="space-y-4">
            {selectedAction()}
            {agentDecisionFlow()}
          </aside>
        </div>
      </div>
    );
  }

  function blueprintView() {
    return (
      <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
        <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Building2 size={18} className="text-indigo-600" />
            <h2 className="text-lg font-semibold tracking-normal">Domain Blueprints</h2>
          </div>
          <div className="mt-4 space-y-2">
            {domainBlueprints.map((blueprint) => (
              <button
                key={blueprint.id}
                onClick={() => setSelectedBlueprintId(blueprint.id)}
                className={`w-full rounded-md border p-3 text-left transition ${
                  selectedBlueprintId === blueprint.id
                    ? "border-indigo-200 bg-indigo-50"
                    : "border-black/10 bg-[#fbfaf8] hover:bg-black/[0.025]"
                }`}
              >
                <p className="text-sm font-semibold">{blueprint.name}</p>
                <p className="mt-2 text-sm leading-6 text-black/56">{blueprint.summary}</p>
              </button>
            ))}
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase text-indigo-700">New Account Builder</p>
                <h2 className="mt-1 text-xl font-semibold tracking-normal">Reusable account configuration</h2>
                <p className="mt-2 text-sm leading-6 text-black/58">
                  {selectedBlueprint.name} supplies defaults; approved edits become company-specific planner context.
                </p>
              </div>
              <span className="rounded-md border border-black/10 bg-[#f7f6f3] px-3 py-1 text-xs font-semibold text-black/58">
                {blueprintStatus}
              </span>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                Account name
                <input
                  value={blueprintDraft.account_name}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, account_name: event.target.value }))}
                  className="h-10 rounded-md border border-black/10 bg-[#fbfaf8] px-3 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Segment
                <input
                  value={blueprintDraft.segment}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, segment: event.target.value }))}
                  className="h-10 rounded-md border border-black/10 bg-[#fbfaf8] px-3 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium md:col-span-2">
                Primary user
                <input
                  value={blueprintDraft.primary_user}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, primary_user: event.target.value }))}
                  className="h-10 rounded-md border border-black/10 bg-[#fbfaf8] px-3 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium md:col-span-2">
                Description
                <textarea
                  value={blueprintDraft.description}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, description: event.target.value }))}
                  className="min-h-[96px] resize-none rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="flex items-center gap-2 text-sm font-medium md:col-span-2">
                <input
                  type="checkbox"
                  checked={blueprintDraft.needs_candidate_workflow}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, needs_candidate_workflow: event.target.checked }))}
                />
                Needs candidate/BGV workflow
              </label>
            </div>
          </section>

          <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
            <div className="grid gap-4 xl:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                Source types
                <textarea
                  value={blueprintDraft.source_types.join("\n")}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, source_types: splitLines(event.target.value) }))}
                  className="min-h-[130px] resize-none rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Memory types
                <textarea
                  value={blueprintDraft.memory_types.join("\n")}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, memory_types: splitLines(event.target.value) }))}
                  className="min-h-[130px] resize-none rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium xl:col-span-2">
                Company-specific responsibilities
                <textarea
                  value={formatRoles(blueprintDraft.roles)}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, roles: parseRoles(event.target.value) }))}
                  className="min-h-[150px] resize-none rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium xl:col-span-2">
                Business rules
                <textarea
                  value={formatRules(blueprintDraft.business_rules)}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, business_rules: parseRules(event.target.value) }))}
                  className="min-h-[150px] resize-none rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Recommendation categories
                <textarea
                  value={blueprintDraft.recommendation_categories.join("\n")}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, recommendation_categories: splitLines(event.target.value) }))}
                  className="min-h-[130px] resize-none rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Agents enabled
                <textarea
                  value={blueprintDraft.agents_enabled.join("\n")}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, agents_enabled: splitLines(event.target.value) }))}
                  className="min-h-[130px] resize-none rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="grid gap-1 text-sm font-medium xl:col-span-2">
                Success metrics
                <textarea
                  value={formatMetrics(blueprintDraft.success_metrics)}
                  onChange={(event) => setBlueprintDraft((current) => ({ ...current, success_metrics: parseMetrics(event.target.value) }))}
                  className="min-h-[130px] resize-none rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-md bg-[#f7f6f3] px-2 py-1 font-semibold text-black/55 ring-1 ring-black/8">
                  {blueprintDraft.source_types.length} sources
                </span>
                <span className="rounded-md bg-[#f7f6f3] px-2 py-1 font-semibold text-black/55 ring-1 ring-black/8">
                  {blueprintDraft.roles.length} roles
                </span>
                <span className="rounded-md bg-[#f7f6f3] px-2 py-1 font-semibold text-black/55 ring-1 ring-black/8">
                  {blueprintDraft.business_rules.length} rules
                </span>
                <span className="rounded-md bg-[#f7f6f3] px-2 py-1 font-semibold text-black/55 ring-1 ring-black/8">
                  {blueprintDraft.success_metrics.length} metrics
                </span>
              </div>
              <button
                onClick={handleSaveBlueprintConfiguration}
                disabled={!blueprintDraft.account_name.trim() || !blueprintDraft.segment.trim()}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-black px-4 text-sm font-semibold text-white transition hover:bg-black/82 disabled:cursor-not-allowed disabled:bg-black/25"
              >
                <Database size={16} />
                Store Configuration
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  function intakeView() {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-4">
        <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-normal">Company Profile</h2>
              <p className="text-sm text-black/55">Store approved business context before running recommendations.</p>
            </div>
            <span className="rounded-md border border-black/10 bg-[#f7f6f3] px-3 py-1 text-xs font-semibold text-black/58">
              {profileStatus}
            </span>
          </div>
          <textarea
            value={businessProfile}
            onChange={(event) => setBusinessProfile(event.target.value)}
            placeholder="Describe what the company does, who its customers are, who uses Flow360, what decisions matter, key risks, and the business outcomes to optimize."
            className="mt-4 min-h-[180px] w-full resize-none rounded-lg border border-black/10 bg-[#fbfaf8] p-4 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
          <button
            onClick={handleSaveBusinessProfile}
            disabled={!businessProfile.trim()}
            className="mt-3 inline-flex h-10 items-center gap-2 rounded-md bg-black px-4 text-sm font-semibold text-white transition hover:bg-black/82 disabled:cursor-not-allowed disabled:bg-black/20"
          >
            <Database size={16} />
            Store Profile
          </button>
        </section>

        <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-normal">Interaction Intake</h2>
              <p className="text-sm text-black/55">Paste meeting notes or upload context, then run the planner.</p>
            </div>
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-black/10 px-3 text-sm font-medium hover:bg-black/5">
              <Upload size={16} />
              <span>{uploadStatus}</span>
              <input type="file" className="sr-only" onChange={(event) => handleUpload(event.target.files?.[0])} />
            </label>
          </div>
          <textarea
            value={interaction}
            onChange={(event) => setInteraction(event.target.value)}
            className="mt-4 min-h-[360px] w-full resize-none rounded-lg border border-black/10 bg-[#fbfaf8] p-4 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
          <button
            onClick={handleRunPlanner}
            disabled={!session?.account.id || isRunning}
            className="mt-3 inline-flex h-10 items-center gap-2 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-black/20"
          >
            <Send size={16} />
            Analyze Interaction
          </button>
        </section>
        </div>

        <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold tracking-normal">Risk And Confidence</h2>
          <div className="mt-4 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={state.riskTrend} margin={{ top: 10, right: 12, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="#e7e5df" strokeDasharray="3 3" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Line
                  type="linear"
                  dataKey="risk"
                  stroke="#f43f5e"
                  strokeWidth={3}
                  dot={{ r: 4, fill: "#f43f5e" }}
                  isAnimationActive={false}
                />
                <Line
                  type="linear"
                  dataKey="confidence"
                  stroke="#4f46e5"
                  strokeWidth={3}
                  dot={{ r: 4, fill: "#4f46e5" }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
            {state.riskTrend.length === 0 && (
              <div className="flex h-full items-center justify-center rounded-md border border-dashed border-black/12 text-sm text-black/50">
                No trend data yet
              </div>
            )}
          </div>
          <div className="grid gap-2 text-sm">
            <p className="rounded-md bg-rose-50 px-3 py-2 text-rose-800">Urgency: {String(analysis.urgency_score ?? 91)}/100</p>
            <p className="rounded-md bg-indigo-50 px-3 py-2 text-indigo-800">Health: {String(analysis.account_health ?? "amber")}</p>
          </div>
        </section>
      </div>
    );
  }

  function dataView() {
    return (
      <div className="space-y-4">
        <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-normal">Company Data Workspace</h2>
              <p className="text-sm text-black/55">
                Add, edit, and review the approved business data Flow360 can use for retrieval, memory, and recommendations.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {dataStatus && (
                <span className="rounded-md border border-black/10 bg-[#f7f6f3] px-3 py-1 text-xs font-semibold text-black/58">
                  {dataStatus}
                </span>
              )}
              <button
                onClick={() => refreshWorkspaceData()}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-black/10 px-3 text-sm font-semibold hover:bg-black/5"
              >
                <Database size={16} />
                Refresh
              </button>
            </div>
          </div>
        </section>

        <div className="grid gap-4 xl:grid-cols-2">
          {workspaceSections.map((section) => {
            const form = workspaceForms[section.kind] ?? {};
            const items = workspaceData[section.kind] ?? [];
            const editingId = editingItems[section.kind];
            return (
              <section key={section.kind} className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold tracking-normal">{section.title}</h2>
                    <p className="text-sm leading-6 text-black/55">{section.description}</p>
                  </div>
                  <span className="rounded-md bg-[#f7f6f3] px-2 py-1 text-xs font-semibold text-black/50 ring-1 ring-black/8">
                    {items.length} stored
                  </span>
                </div>

                <div className="mt-4 grid gap-3">
                  {section.fields.map((field) => {
                    const isLong = field === "content" || field === "summary" || field === "responsibilities" || field === "condition" || field === "action" || field === "why_it_matters" || field === "notes";
                    const isBoolean = field === "can_approve" || field === "escalation_authority";
                    return (
                      <label key={`${section.kind}-${field}`} className="grid gap-1 text-sm font-medium">
                        {fieldLabel(field)}
                        {isBoolean ? (
                          <select
                            value={form[field] ?? "false"}
                            onChange={(event) => updateWorkspaceForm(section.kind, field, event.target.value)}
                            className="h-10 rounded-md border border-black/10 bg-[#fbfaf8] px-3 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                          >
                            <option value="false">No</option>
                            <option value="true">Yes</option>
                          </select>
                        ) : isLong ? (
                          <textarea
                            value={form[field] ?? ""}
                            onChange={(event) => updateWorkspaceForm(section.kind, field, event.target.value)}
                            className="min-h-[96px] w-full resize-none rounded-md border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                          />
                        ) : (
                          <input
                            value={form[field] ?? ""}
                            onChange={(event) => updateWorkspaceForm(section.kind, field, event.target.value)}
                            className="h-10 rounded-md border border-black/10 bg-[#fbfaf8] px-3 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                          />
                        )}
                      </label>
                    );
                  })}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => handleSaveWorkspaceItem(section.kind)}
                    className="inline-flex h-9 items-center gap-2 rounded-md bg-black px-3 text-sm font-semibold text-white transition hover:bg-black/82"
                  >
                    <Check size={15} />
                    {editingId ? "Save Edit" : "Add"}
                  </button>
                  {editingId && (
                    <button
                      onClick={() => {
                        setWorkspaceForms((current) => ({ ...current, [section.kind]: {} }));
                        setEditingItems((current) => {
                          const next = { ...current };
                          delete next[section.kind];
                          return next;
                        });
                      }}
                      className="inline-flex h-9 items-center rounded-md border border-black/10 px-3 text-sm font-semibold text-black/62 hover:bg-black/5"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <div className="mt-4 space-y-2">
                  {items.map((item) => (
                    <div key={String(item.id)} className="rounded-md border border-black/10 bg-[#f7f6f3] p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold [overflow-wrap:anywhere]">{itemTitle(item)}</p>
                          {itemDetail(item) && (
                            <p className="mt-1 line-clamp-3 break-words text-sm leading-6 text-black/58 [overflow-wrap:anywhere]">
                              {itemDetail(item)}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            onClick={() => handleEditWorkspaceItem(section.kind, item)}
                            className="rounded-md border border-black/10 bg-white px-2 py-1 text-xs font-semibold text-black/62 hover:bg-black/5"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteWorkspaceItem(section.kind, String(item.id ?? ""))}
                            className="rounded-md border border-rose-200 bg-white px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {items.length === 0 && (
                    <div className="rounded-md border border-dashed border-black/12 bg-[#fbfaf8] p-3 text-sm leading-6 text-black/55">
                      Nothing stored yet.
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  function memoryGraph() {
    const memoryNodes = displayMemory.slice(0, 4);
    const evidenceSeen = new Set<string>();
    const evidenceNodes = selected.evidence
      .filter((item) => {
        const key = `${item.source_id}-${item.source_title}`;
        if (evidenceSeen.has(key)) return false;
        evidenceSeen.add(key);
        return true;
      })
      .slice(0, 2);
    const nodePositions = [
      { className: "left-[5%] top-[12%]", x: 16, y: 24 },
      { className: "right-[5%] top-[12%]", x: 84, y: 24 },
      { className: "left-[7%] bottom-[13%]", x: 18, y: 76 },
      { className: "right-[7%] bottom-[13%]", x: 82, y: 76 },
      { className: "left-[29%] bottom-[4%]", x: 38, y: 88 },
      { className: "right-[29%] bottom-[4%]", x: 62, y: 88 },
    ];
    const graphNodes = [
      ...memoryNodes.map((item, index) => ({
        id: item.id,
        label: item.title,
        detail: item.memory_type,
        confidence: item.confidence,
        kind: "memory",
        className: nodePositions[index].className,
        x: nodePositions[index].x,
        y: nodePositions[index].y,
        style: memoryTypeStyle[item.memory_type],
      })),
      ...evidenceNodes.map((item, index) => ({
        id: item.source_id,
        label: item.source_title,
        detail: item.source_type,
        confidence: Math.round(item.relevance * 100),
        kind: "evidence",
        className: nodePositions[index + 4].className,
        x: nodePositions[index + 4].x,
        y: nodePositions[index + 4].y,
        style: "border-sky-200 bg-sky-50 text-sky-800",
      })),
    ];

    return (
      <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Database size={18} className="text-emerald-600" />
            <h2 className="text-lg font-semibold tracking-normal">Memory Graph</h2>
          </div>
          <p className="text-sm text-black/50">Profile, rules, episodes, and evidence connected to the account.</p>
        </div>

        <div className="relative mt-4 min-h-[430px] overflow-hidden rounded-lg border border-black/10 bg-[#101114] text-white md:h-[430px]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(34,211,238,0.14),transparent_34%),radial-gradient(circle_at_18%_20%,rgba(99,102,241,0.18),transparent_28%),radial-gradient(circle_at_84%_80%,rgba(16,185,129,0.12),transparent_30%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:42px_42px]" />
          <svg className="absolute inset-0 hidden h-full w-full md:block" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {graphNodes.map((node) => (
              <line
                key={`line-${node.id}`}
                x1="50"
                y1="50"
                x2={node.x}
                y2={node.y}
                stroke="rgba(125,211,252,0.34)"
                strokeWidth="0.45"
              />
            ))}
          </svg>

          <div className="absolute left-1/2 top-1/2 hidden w-[210px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-cyan-200/30 bg-white/10 p-4 text-center shadow-[0_0_48px_rgba(34,211,238,0.18)] backdrop-blur md:block">
            <p className="text-xs font-semibold uppercase text-cyan-200">Account Memory</p>
            <p className="mt-2 text-lg font-semibold">{displayAccount.name}</p>
            <p className="mt-2 text-xs leading-5 text-white/56">{displayAccount.segment} context nucleus</p>
          </div>

          {graphNodes.map((node) => (
            <div
              key={node.id}
              className={`absolute hidden rounded-lg border p-3 shadow-sm md:block ${
                node.kind === "evidence" ? "w-[160px]" : "w-[190px]"
              } ${node.className} ${node.style}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold uppercase">{node.detail}</p>
                <span className="text-xs font-bold">{node.confidence}%</span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm font-semibold leading-5">{node.label}</p>
            </div>
          ))}

          <div className="relative z-10 grid gap-3 p-4 md:hidden">
            <div className="rounded-xl border border-cyan-200/30 bg-white/10 p-4 text-center shadow-[0_0_48px_rgba(34,211,238,0.18)] backdrop-blur">
              <p className="text-xs font-semibold uppercase text-cyan-200">Account Memory</p>
              <p className="mt-2 text-lg font-semibold">{displayAccount.name}</p>
              <p className="mt-2 text-xs leading-5 text-white/56">{displayAccount.segment} context nucleus</p>
            </div>
            <div className="grid gap-2">
              {graphNodes.map((node) => (
                <div key={`mobile-${node.id}`} className={`rounded-lg border p-3 shadow-sm ${node.style}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold uppercase">{node.detail}</p>
                    <span className="text-xs font-bold">{node.confidence}%</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold leading-5">{node.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  function memoryAskPanel() {
    return (
      <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <MessageSquare size={18} className="text-indigo-600" />
          <h2 className="text-lg font-semibold tracking-normal">Ask Memory</h2>
        </div>
        <p className="mt-1 text-sm text-black/55">Ask account-history, rule, evidence, or reviewer-feedback questions.</p>
        <textarea
          value={memoryQuestion}
          onChange={(event) => setMemoryQuestion(event.target.value)}
          className="mt-4 min-h-[96px] w-full resize-none rounded-lg border border-black/10 bg-[#fbfaf8] p-3 text-sm leading-6 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
        />
        <button
          onClick={handleAskMemory}
          className="mt-3 inline-flex h-10 items-center gap-2 rounded-md bg-black px-4 text-sm font-semibold text-white transition hover:bg-black/82"
        >
          {isAskingMemory ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          Ask
        </button>

        <div className="mt-4 rounded-lg border border-black/10 bg-[#f7f6f3] p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">Memory Answer</p>
            <span className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-black/62 ring-1 ring-black/8">
              {memoryResponse?.confidence ?? 91}% confidence
            </span>
          </div>
          <p className="mt-3 whitespace-pre-line text-sm leading-6 text-black/66">
            {memoryResponse?.answer ??
              "Ask a question to summarize account memory, explain why an action matters, or identify what context is missing."}
          </p>
          {!!memoryResponse?.memory_used.length && (
            <div className="mt-4 flex flex-wrap gap-2">
              {Array.from(
                new Map(memoryResponse.memory_used.map((item) => [`${item.memory_type}-${item.title}`, item])).values(),
              )
                .slice(0, 3)
                .map((item) => (
                <span key={item.id} className="rounded-md bg-white px-2 py-1 text-xs font-medium text-black/58 ring-1 ring-black/8">
                  {item.title}
                </span>
                ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  function memoryView() {
    return (
      <div className="space-y-4">
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
          {memoryGraph()}
          {memoryAskPanel()}
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Database size={18} className="text-emerald-600" />
              <h2 className="text-lg font-semibold tracking-normal">Memory Cards</h2>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-1">
              {displayMemory.map((item) => (
                <div key={item.id} className="rounded-md bg-[#f7f6f3] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{item.title}</p>
                    <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${memoryTypeStyle[item.memory_type]}`}>
                      {item.memory_type}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-5 text-black/62">{item.summary}</p>
                </div>
              ))}
              {displayMemory.length === 0 && (
                <div className="rounded-md border border-dashed border-black/12 bg-[#fbfaf8] p-3 text-sm leading-6 text-black/55">
                  No memory cards yet.
                </div>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <FileText size={18} className="text-amber-600" />
              <h2 className="text-lg font-semibold tracking-normal">Evidence For Selected Action</h2>
            </div>
            <div className="mt-4 space-y-3">
              {selected.evidence.map((item) => (
                <div key={`${selected.id}-${item.source_id}`} className="border-l-2 border-indigo-300 pl-3">
                  <p className="text-sm font-semibold">{item.source_title}</p>
                  <p className="mt-1 text-xs uppercase text-black/42">
                    {item.source_type} - relevance {Math.round(item.relevance * 100)}%
                  </p>
                  <p className="mt-2 text-sm leading-6 text-black/62">{item.snippet}</p>
                </div>
              ))}
              {selected.evidence.length === 0 && (
                <div className="rounded-md border border-dashed border-black/12 bg-[#fbfaf8] p-3 text-sm leading-6 text-black/55">
                  No evidence selected yet.
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  function historyView() {
    const activeCase = selectedPlannerRun;
    const approvedCount = activeCase?.recommendations.filter((item) => item.status === "approved").length ?? 0;
    const rejectedCount = activeCase?.recommendations.filter((item) => item.status === "rejected").length ?? 0;
    const pendingCount = activeCase?.recommendations.filter((item) => item.status === "pending").length ?? 0;

    return (
      <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
        <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-normal">Planner History</h2>
              <p className="text-sm text-black/55">Each run is a separate business case.</p>
            </div>
            <span className="rounded-md bg-[#f7f6f3] px-2 py-1 text-xs font-semibold text-black/50 ring-1 ring-black/8">
              {plannerRuns.length} cases
            </span>
          </div>
          <div className="mt-4 space-y-2">
            {plannerRuns.map((plannerRun) => {
              const approvals = plannerRun.recommendations.filter((item) => item.status === "approved").length;
              const rejections = plannerRun.recommendations.filter((item) => item.status === "rejected").length;
              return (
                <button
                  key={plannerRun.id}
                  onClick={() => {
                    setSelectedRunId(plannerRun.id);
                    setSelected(plannerRun.recommendations[0] ?? emptyRecommendation);
                  }}
                  className={`w-full rounded-md border p-3 text-left transition ${
                    selectedRunId === plannerRun.id
                      ? "border-indigo-200 bg-indigo-50"
                      : "border-black/10 bg-[#fbfaf8] hover:bg-black/[0.025]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-semibold [overflow-wrap:anywhere]">{plannerRun.title}</h3>
                      <p className="mt-1 text-xs text-black/45">
                        {plannerRun.created_at ? new Date(plannerRun.created_at).toLocaleString() : "No timestamp"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-white px-2 py-1 text-xs font-semibold text-black/58 ring-1 ring-black/8">
                      {plannerRun.status}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-md bg-white px-2 py-1 text-black/58 ring-1 ring-black/8">
                      {plannerRun.recommendations.length} actions
                    </span>
                    <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-700 ring-1 ring-emerald-100">
                      {approvals} approved
                    </span>
                    <span className="rounded-md bg-rose-50 px-2 py-1 text-rose-700 ring-1 ring-rose-100">
                      {rejections} rejected
                    </span>
                  </div>
                </button>
              );
            })}
            {plannerRuns.length === 0 && (
              <div className="rounded-md border border-dashed border-black/12 bg-[#fbfaf8] p-4 text-sm leading-6 text-black/55">
                No planner cases yet. Add or paste an intake, then run the planner.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
          {!activeCase && (
            <div className="rounded-md border border-dashed border-black/12 bg-[#fbfaf8] p-4 text-sm leading-6 text-black/55">
              Select a planner case to inspect its recommendations, evidence, approvals, and execution trace.
            </div>
          )}
          {activeCase && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase text-black/45">Planner Run / Case</p>
                  <h2 className="mt-2 break-words text-xl font-semibold tracking-normal [overflow-wrap:anywhere]">
                    {activeCase.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-black/58">{activeCase.objective}</p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-md bg-slate-50 px-2 py-1 font-semibold text-slate-700 ring-1 ring-slate-200">
                    {pendingCount} pending
                  </span>
                  <span className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    {approvedCount} approved
                  </span>
                  <span className="rounded-md bg-rose-50 px-2 py-1 font-semibold text-rose-700 ring-1 ring-rose-200">
                    {rejectedCount} rejected
                  </span>
                </div>
              </div>

              {activeCase.intake_text && (
                <div className="rounded-md bg-[#f7f6f3] p-3">
                  <p className="text-xs font-semibold uppercase text-black/45">Intake</p>
                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-black/64">{activeCase.intake_text}</p>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold">Generated Actions</h3>
                <div className="mt-3 space-y-2">
                  {activeCase.recommendations.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setSelected(item)}
                      className={`w-full rounded-md border p-3 text-left transition ${
                        selected.id === item.id ? "border-indigo-200 bg-indigo-50" : "border-black/10 bg-[#fbfaf8] hover:bg-black/[0.025]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{item.title}</p>
                        <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${statusClass[item.status]}`}>
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-black/58">{item.action}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 xl:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold">Evidence</h3>
                  <div className="mt-3 space-y-2">
                    {activeCase.retrieved_context.slice(0, 5).map((item) => (
                      <div key={`${activeCase.id}-${item.source_id}`} className="rounded-md bg-[#f7f6f3] p-3">
                        <p className="text-sm font-semibold">{item.source_title}</p>
                        <p className="mt-1 text-xs uppercase text-black/42">{item.source_type}</p>
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-black/58">{item.snippet}</p>
                      </div>
                    ))}
                    {activeCase.retrieved_context.length === 0 && (
                      <div className="rounded-md border border-dashed border-black/12 bg-[#fbfaf8] p-3 text-sm text-black/55">
                        No evidence captured for this case.
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold">Execution Trace</h3>
                  <div className="mt-3 space-y-2">
                    {activeCase.agent_trace.map((step, index) => (
                      <div key={`${activeCase.id}-${step.name}-${index}`} className="rounded-md bg-[#f7f6f3] p-3">
                        <p className="text-sm font-semibold">{index + 1}. {step.name}</p>
                        <p className="mt-1 text-sm leading-6 text-black/58">{step.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  function traceView() {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="rounded-lg border border-black/10 bg-[#111111] p-4 text-white shadow-sm">
          <div className="flex items-center gap-2">
            <BadgeCheck size={18} className="text-cyan-300" />
            <h2 className="text-lg font-semibold tracking-normal">Agent Trace</h2>
          </div>
          <div className="mt-4 space-y-4">
            {(trace.length
              ? trace
              : [
                  {
                    name: "Planner Agent",
                    summary: "Ready to orchestrate ingestion, retrieval, analysis, recommendation, and memory.",
                  },
                ]
            ).map((step, index) => (
              <div key={`${step.name}-${index}`} className="grid grid-cols-[24px_1fr] gap-3">
                <div className="mt-1 flex h-6 w-6 items-center justify-center rounded-md bg-white/10 text-xs font-bold">
                  {index + 1}
                </div>
                <div>
                  <p className="text-sm font-semibold">{step.name}</p>
                  <p className="mt-1 text-sm leading-5 text-white/64">{step.summary}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <aside className="space-y-4">
          {agentDecisionFlow()}
          <section className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-semibold tracking-normal">Run Status</h2>
            <div className="mt-4 grid gap-2 text-sm">
              <div className="flex items-center justify-between rounded-md bg-[#f7f6f3] px-3 py-2">
                <span className="text-black/48">Mode</span>
                <span className="font-medium">{run?.mode ?? state.mode}</span>
              </div>
              <div className="flex items-center justify-between rounded-md bg-[#f7f6f3] px-3 py-2">
                <span className="text-black/48">Actions</span>
                <span className="font-medium">{recommendations.length}</span>
              </div>
              <div className="flex items-center justify-between rounded-md bg-[#f7f6f3] px-3 py-2">
                <span className="text-black/48">Evidence sources</span>
                <span className="font-medium">{sourceCount}</span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#f4f3f0] px-4 py-8 text-[#141414]">
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-5xl items-center">
          <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
            <section className="flex flex-col justify-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-md bg-black text-white">
                <Sparkles size={20} />
              </div>
              <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-normal sm:text-5xl">
                Flow360 company workspace
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-black/62">
                Create separate company accounts, load approved business context, and keep recommendations, memory, and feedback scoped to that company.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {[
                  ["Company context", "Accounts, stakeholders, rules, and source documents."],
                  ["Planner runs", "Actions are generated from that company’s approved data."],
                  ["Stored memory", "Human review becomes company-specific memory."],
                ].map(([title, body]) => (
                  <div key={title} className="rounded-lg border border-black/10 bg-white p-4 shadow-sm">
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="mt-2 text-sm leading-6 text-black/56">{body}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-black/10 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                {authMode === "signup" ? <Building2 size={18} className="text-indigo-600" /> : <LogIn size={18} className="text-indigo-600" />}
                <h2 className="text-lg font-semibold tracking-normal">
                  {authMode === "signup" ? "Create Company" : "Company Login"}
                </h2>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-md bg-[#f7f6f3] p-1">
                <button
                  onClick={() => setAuthMode("signup")}
                  className={`h-9 rounded-md text-sm font-semibold ${authMode === "signup" ? "bg-white shadow-sm" : "text-black/55"}`}
                >
                  Sign up
                </button>
                <button
                  onClick={() => setAuthMode("login")}
                  className={`h-9 rounded-md text-sm font-semibold ${authMode === "login" ? "bg-white shadow-sm" : "text-black/55"}`}
                >
                  Log in
                </button>
              </div>

              <div className="mt-4 grid gap-3">
                {authMode === "signup" && (
                  <>
                    <label className="grid gap-1 text-sm font-medium">
                      Company name
                      <input
                        value={authForm.company_name}
                        onChange={(event) => setAuthForm((current) => ({ ...current, company_name: event.target.value }))}
                        className="h-10 rounded-md border border-black/10 bg-[#fbfaf8] px-3 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                      />
                    </label>
                    <label className="grid gap-1 text-sm font-medium">
                      Industry
                      <input
                        value={authForm.industry}
                        onChange={(event) => setAuthForm((current) => ({ ...current, industry: event.target.value }))}
                        className="h-10 rounded-md border border-black/10 bg-[#fbfaf8] px-3 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                      />
                    </label>
                  </>
                )}
                <label className="grid gap-1 text-sm font-medium">
                  Work email
                  <input
                    type="email"
                    value={authForm.email}
                    onChange={(event) => setAuthForm((current) => ({ ...current, email: event.target.value }))}
                    className="h-10 rounded-md border border-black/10 bg-[#fbfaf8] px-3 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  Password
                  <input
                    type="password"
                    value={authForm.password}
                    onChange={(event) => setAuthForm((current) => ({ ...current, password: event.target.value }))}
                    className="h-10 rounded-md border border-black/10 bg-[#fbfaf8] px-3 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
              </div>

              {authError && (
                <p className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm leading-6 text-rose-700">{authError}</p>
              )}

              <button
                onClick={handleAuthSubmit}
                disabled={isAuthenticating}
                className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-black px-4 text-sm font-semibold text-white transition hover:bg-black/82 disabled:cursor-not-allowed disabled:bg-black/30"
              >
                {isAuthenticating ? <Loader2 size={16} className="animate-spin" /> : authMode === "signup" ? <Building2 size={16} /> : <LogIn size={16} />}
                {authMode === "signup" ? "Create workspace" : "Log in"}
              </button>
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f4f3f0] text-[#141414]">
      <div className="flex min-h-screen">
        <aside className="hidden w-[88px] shrink-0 border-r border-black/10 bg-white/78 px-3 py-5 lg:block">
          <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-md border border-black/10 bg-black text-white">
            <Sparkles size={20} />
          </div>
          <nav className="space-y-3">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                aria-label={item.label}
                aria-pressed={activeView === item.id}
                title={item.label}
                className={`flex h-12 w-12 items-center justify-center rounded-md border transition ${
                  activeView === item.id
                    ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                    : "border-transparent bg-transparent text-black hover:border-black/10 hover:bg-black/5"
                }`}
              >
                <item.icon size={20} />
              </button>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 overflow-hidden">
          <header className="flex flex-col gap-4 border-b border-black/10 bg-white/82 px-4 py-4 backdrop-blur md:flex-row md:items-center md:justify-between md:px-5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-indigo-700">Flow360 Command Center</p>
              <h1 className="mt-1 max-w-full break-words text-xl font-semibold tracking-normal text-black [overflow-wrap:anywhere] sm:text-3xl">
                {displayAccount.name}
              </h1>
              <p className="mt-1 max-w-full break-words text-sm leading-6 text-black/58 [overflow-wrap:anywhere] sm:max-w-2xl">
                {displayAccount.segment} account with planner-led recommendations, evidence, and persistent memory.
              </p>
              <p className="mt-1 text-xs text-black/42">{session.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleRunPlanner}
                disabled={!session.account.id || isRunning}
                className="inline-flex h-10 w-fit items-center gap-2 rounded-md bg-black px-4 text-sm font-semibold text-white transition hover:bg-black/82 disabled:cursor-not-allowed disabled:bg-black/25"
              >
                {isRunning ? <Loader2 size={16} className="animate-spin" /> : <Brain size={16} />}
                Run Planner
              </button>
              <button
                onClick={handleLogout}
                className="inline-flex h-10 w-fit items-center rounded-md border border-black/10 px-3 text-sm font-semibold text-black/68 transition hover:bg-black/5"
              >
                Log out
              </button>
            </div>
          </header>

          <div className="border-b border-black/10 bg-white/68 px-4 py-3 lg:hidden">
            <div className="flex gap-2 overflow-x-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id)}
                  className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-md border px-3 text-sm font-medium ${
                    activeView === item.id
                      ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                      : "border-black/10 bg-white text-black/70"
                  }`}
                >
                  <item.icon size={16} />
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mx-auto w-full max-w-[1440px] p-4">
            {activeView === "command" && commandView()}
            {activeView === "history" && historyView()}
            {activeView === "blueprint" && blueprintView()}
            {activeView === "intake" && intakeView()}
            {activeView === "data" && dataView()}
            {activeView === "memory" && memoryView()}
            {activeView === "trace" && traceView()}
          </div>
        </main>
      </div>
    </div>
  );
}
