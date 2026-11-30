/**
 * TAYO Frontend Typed API Client
 * Master Engineering Directive V14.0
 * Connects tayo-web to the FastAPI backend (Auth, Profile, Opportunities, Matches, Action Plans, Outreach, AI & Integration Status).
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:8000" : "");
export const legacyApiAvailable = Boolean(API_BASE_URL);
/** Sent on the window when the research service refuses a session that could not be renewed. */
export const signedOutEvent = "tayo:research-signed-out";

// ==========================================
// AUTHENTICATION CONTRACTS
// ==========================================

export interface UserResponse {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token?: string | null;
  token_type: string;
  expires_in?: number;
  user: UserResponse;
  organization_id?: string | null;
}

export interface ApplicationOutcomeRequest {
  opportunity_id?: number | null;
  outcome_status: "APPLIED" | "INTERVIEW" | "OFFER" | "REJECTED" | "NO_REPLY";
  organization_name?: string | null;
  role_title?: string | null;
  notes?: string | null;
  applied_at?: string | null;
}

export interface ApplicationOutcomeItem {
  id: string;
  user_id: string;
  opportunity_id?: number | null;
  outcome_status: string;
  organization_name?: string | null;
  role_title?: string | null;
  notes?: string | null;
  applied_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface BetaAdminSummary {
  total_registered_users: number;
  authentic_developer_users: number;
  external_beta_users: number;
  onboarding_completed_users: number;
  total_discoveries_count: number;
  total_opportunities_count: number;
  total_matches_count: number;
  total_action_plans_count: number;
  total_completed_actions_count: number;
  total_outreach_drafts_count: number;
  total_approved_drafts_count: number;
  total_feedback_submissions: number;
  total_reported_issues: number;
  total_recorded_outcomes: number;
  outcomes_breakdown: Record<string, number>;
  system_readiness_state: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  full_name: string;
  role?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

// ==========================================
// PROFILE CONTRACTS
// ==========================================

export interface ProfileSkill {
  name: string;
  category?: string;
  competency_level?: string;
}

export interface ProfileProject {
  name: string;
  description?: string;
  domain?: string;
}

export interface ProfilePublication {
  title: string;
  venue?: string;
  publication_year?: number;
}

export interface ProfileExperience {
  title: string;
  organization: string;
  start_date?: string;
  end_date?: string;
  description?: string;
}

export interface ProfileEvidenceItem {
  id: string;
  attribute_name: string;
  raw_excerpt: string;
  confidence: number;
  source_type: string;
  source_id?: string;
}

export interface UserProfileResponse {
  id: string;
  user_id: string;
  headline?: string;
  summary?: string;
  is_complete: boolean;
  canonical_version: number;
  quality_score?: number;
  skills: ProfileSkill[];
  projects: ProfileProject[];
  publications: ProfilePublication[];
  experiences?: ProfileExperience[];
  evidence?: ProfileEvidenceItem[];
}

export interface ResumeUploadResponse {
  status: string;
  document_id: string;
  filename: string;
  user_id: string;
  message: string;
  profile_quality_score?: number;
  profile?: UserProfileResponse;
}

// ==========================================
// OPPORTUNITY CONTRACTS
// ==========================================

export interface OpportunityEvidenceItem {
  id: number;
  attribute_name: string;
  raw_excerpt: string;
  confidence: number;
  created_at: string;
}

export interface OpportunitySourceItem {
  id: number;
  source_url: string;
  source_title?: string;
  domain?: string;
  source_type: string;
  confidence: number;
  status: string;
}

export interface OpportunityRequirementItem {
  id: number;
  requirement_type: string;
  skill_or_credential: string;
  description?: string;
  importance_weight: number;
}

export interface OpportunityListItem {
  id: number;
  uuid: string;
  title: string;
  institution?: string;
  institution_name?: string;
  department?: string;
  opportunity_type: string;
  status: string;
  freshness: string;
  verification_status: string;
  deadline?: string | null;
  location_text?: string | null;
  is_remote: boolean;
  research_area?: string | null;
  confidence: number;
  discovered_at: string;
  url: string;
}

export interface OpportunityDetailedResponse extends OpportunityListItem {
  description?: string | null;
  last_seen_at?: string;
  sources: OpportunitySourceItem[];
  evidence: OpportunityEvidenceItem[];
  requirements: OpportunityRequirementItem[];
}

export interface OpportunityListResponse {
  total: number;
  page: number;
  page_size: number;
  opportunities: OpportunityListItem[];
}

export interface InteractiveDiscoveryResponse {
  query: string;
  discovered_count: number;
  new_opportunities_count: number;
  opportunities: OpportunityListItem[];
}

// ==========================================
// MATCHING & GAP & ACTION PLAN CONTRACTS
// ==========================================

export interface FitScores {
  overall: number;
  skill_fit: number;
  research_fit: number;
  eligibility_fit: number;
}

export interface MatchEvidenceCitation {
  attribute: string;
  user_evidence?: string;
  opportunity_evidence?: string;
  confidence: number;
}

export interface MatchSummaryItem {
  id: string;
  opportunity_id: number;
  opportunity_title: string;
  institution?: string;
  overall_score: number;
  fit_scores: FitScores;
  status: string;
  why_matched: string;
  created_at: string;
}

export interface MatchDetailResponse {
  id: string;
  user_id: string;
  opportunity_id: number;
  overall_score: number;
  fit_scores: FitScores;
  status: string;
  why_matched: string;
  evidence_citations: MatchEvidenceCitation[];
  opportunity: OpportunityDetailedResponse;
  created_at: string;
}

export interface GapItem {
  id: string;
  match_id: string;
  opportunity_id: number;
  gap_type: string;
  current_capability?: string;
  required_capability: string;
  missing_element: string;
  severity: string;
  priority: string;
  evidence?: string;
  recommended_action: string;
}

export interface ActionPlanStep {
  id: string;
  plan_id: string;
  step_number: number;
  goal: string;
  milestone?: string;
  priority: string;
  deadline?: string;
  status: string; // PENDING, IN_PROGRESS, COMPLETED
  completed_at?: string | null;
}

export interface ActionPlanResponse {
  id: string;
  match_id: string;
  opportunity_id: number;
  goal: string;
  total_steps: number;
  completed_steps: number;
  status: string;
  steps: ActionPlanStep[];
}

// ==========================================
// OUTREACH CONTRACTS
// ==========================================

export interface OutreachDraftItem {
  id: string;
  match_id: string;
  opportunity_id: number;
  opportunity_title?: string;
  recipient_name?: string;
  recipient_email?: string;
  subject: string;
  body: string;
  status: string; // DRAFTED, APPROVED, REJECTED
  tone: string;
  evidence_used: string[];
  created_at: string;
  updated_at: string;
}

export interface OutreachApprovalResponse {
  draft_id: string;
  status: string;
  approved_by: string;
  approved_at: string;
  auto_send_enforced: boolean;
  notes?: string;
}

// ==========================================
// DASHBOARD SUMMARY CONTRACT
// ==========================================

export interface DashboardSummaryResponse {
  user: UserResponse;
  profile_quality_score: number;
  discovered_opportunities_count: number;
  matched_opportunities_count: number;
  pending_actions_count: number;
  pending_approvals_count: number;
  top_matches: MatchSummaryItem[];
  pending_action_steps: ActionPlanStep[];
  pending_drafts: OutreachDraftItem[];
  ai_status: {
    active_provider: string;
    is_live: boolean;
    gemini_healthy: boolean;
    groq_healthy: boolean;
  };
  integrations_status: {
    resend_ready: boolean;
    discovery_providers: string[];
  };
}

// ==========================================
// AI & INTEGRATION CONTRACTS
// ==========================================

export interface AIProviderStatus {
  provider: string;
  configured: boolean;
  enabled: boolean;
  health: string;
  capabilities: Record<string, boolean>;
  cost_mode: string;
  error?: string | null;
}

export interface AIStatus {
  active_provider: string;
  available_providers: string[];
  provider_health: Record<string, string>;
  current_model: string;
  cost_mode: string;
  rate_limit_state: Record<string, unknown>;
  gemini_state: string;
  groq_state: string;
  openrouter_state: string;
  ollama_state: string;
  bedrock_state: string;
  timestamp: string;
}

export interface IntegrationProviderStatus {
  provider: string;
  category: string;
  configured: boolean;
  enabled: boolean;
  health: string;
  latency_ms: number;
  cost_mode: string;
  privacy_mode: string;
  capabilities: string[];
  error?: string | null;
}

export interface IntegrationOverview {
  total_integrations: number;
  configured_count: number;
  healthy_count: number;
  health_map: Record<string, string>;
  providers: IntegrationProviderStatus[];
  timestamp: string;
}

// ==========================================
// CLIENT IMPLEMENTATION
// ==========================================

class TayoApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    if (typeof window !== "undefined") {
      this.token = localStorage.getItem("tayo_auth_token");
    }
  }

  setToken(token: string | null) {
    this.setTokens(token);
  }

  setTokens(accessToken: string | null, refreshToken?: string | null) {
    this.token = accessToken;
    if (typeof window !== "undefined") {
      if (accessToken) {
        localStorage.setItem("tayo_auth_token", accessToken);
      } else {
        localStorage.removeItem("tayo_auth_token");
      }
      if (refreshToken) {
        localStorage.setItem("tayo_refresh_token", refreshToken);
      } else if (refreshToken === null || !accessToken) {
        localStorage.removeItem("tayo_refresh_token");
      }
    }
  }

  getToken(): string | null {
    if (!this.token && typeof window !== "undefined") {
      this.token = localStorage.getItem("tayo_auth_token");
    }
    return this.token;
  }

  getRefreshToken(): string | null {
    if (typeof window !== "undefined") {
      return localStorage.getItem("tayo_refresh_token");
    }
    return null;
  }

  async refreshSession(): Promise<AuthTokenResponse | null> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken || !this.baseUrl) return null;

    try {
      const res = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (!res.ok) {
        this.setTokens(null, null);
        return null;
      }

      const data = (await res.json()) as AuthTokenResponse;
      this.setTokens(data.access_token, data.refresh_token || null);
      return data;
    } catch {
      this.setTokens(null, null);
      return null;
    }
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    if (!this.baseUrl) throw new Error("The research workspace is awaiting server activation.");
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const currentToken = this.getToken();
    if (currentToken) {
      headers["Authorization"] = `Bearer ${currentToken}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000); // 35s timeout for AI reasoning

    try {
      let res = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      // Automatic refresh rotation interceptor on 401
      if (
        res.status === 401 &&
        !endpoint.includes("/auth/refresh") &&
        !endpoint.includes("/auth/login") &&
        !endpoint.includes("/auth/signup")
      ) {
        const refreshed = await this.refreshSession();
        if (refreshed?.access_token) {
          headers["Authorization"] = `Bearer ${refreshed.access_token}`;
          res = await fetch(url, {
            ...options,
            headers,
            signal: controller.signal,
          });
        }
      }

      // Still refused after trying to renew the session: the account is signed out. Say so to the app,
      // so a guarded page sends the person to sign-in instead of showing a list of failed requests.
      if (
        res.status === 401 &&
        !endpoint.includes("/auth/") &&
        typeof window !== "undefined"
      ) {
        this.setTokens(null, null);
        window.dispatchEvent(new Event(signedOutEvent));
      }

      if (!res.ok) {
        const errorText = await res.text();
        let errorJson;
        try {
          errorJson = JSON.parse(errorText);
        } catch {
          errorJson = { message: errorText };
        }
        throw new Error(errorJson.detail || errorJson.message || `API Error: ${res.status}`);
      }

      return (await res.json()) as T;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // ==========================================
  // Authentication
  // ==========================================

  async signup(data: SignupRequest): Promise<AuthTokenResponse> {
    const res = await this.request<AuthTokenResponse>("/api/v1/auth/signup", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (res.access_token) {
      this.setTokens(res.access_token, res.refresh_token || null);
    }
    return res;
  }

  async login(data: LoginRequest): Promise<AuthTokenResponse> {
    const res = await this.request<AuthTokenResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (res.access_token) {
      this.setTokens(res.access_token, res.refresh_token || null);
    }
    return res;
  }

  async getMe(): Promise<UserResponse> {
    return this.request<UserResponse>("/api/v1/auth/me");
  }

  async logout() {
    const refreshToken = this.getRefreshToken();
    if (refreshToken && this.baseUrl) {
      try {
        await fetch(`${this.baseUrl}/api/v1/auth/logout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
      } catch {
        // Silent fail on network error during logout
      }
    }
    this.setTokens(null, null);
  }

  // ==========================================
  // Outcomes & Real-World Milestones (V16.0)
  // ==========================================

  async recordOutcome(data: ApplicationOutcomeRequest): Promise<ApplicationOutcomeItem> {
    return this.request<ApplicationOutcomeItem>("/api/v1/outcomes", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async getOutcomes(statusFilter?: string): Promise<ApplicationOutcomeItem[]> {
    const qs = statusFilter ? `?status_filter=${encodeURIComponent(statusFilter)}` : "";
    return this.request<ApplicationOutcomeItem[]>(`/api/v1/outcomes${qs}`);
  }

  async getBetaAdminSummary(): Promise<BetaAdminSummary> {
    return this.request<BetaAdminSummary>("/api/v1/dashboard/admin/beta-summary");
  }

  // ==========================================
  // Dashboard Command Center
  // ==========================================

  async getDashboardSummary(): Promise<DashboardSummaryResponse> {
    return this.request<DashboardSummaryResponse>("/api/v1/dashboard/summary");
  }

  // ==========================================
  // Profile & Resume Ingestion
  // ==========================================

  async getProfile(): Promise<UserProfileResponse> {
    return this.request<UserProfileResponse>("/api/v1/profile/me");
  }

  async uploadResume(file: File): Promise<ResumeUploadResponse> {
    const formData = new FormData();
    formData.append("file", file);
    return this.request<ResumeUploadResponse>("/api/v1/profile/documents/upload", {
      method: "POST",
      body: formData,
    });
  }

  // ==========================================
  // Opportunities & Multi-Source Discovery
  // ==========================================

  async listOpportunities(params?: {
    page?: number;
    page_size?: number;
    opportunity_type?: string;
    is_remote?: boolean;
    research_area?: string;
  }): Promise<OpportunityListResponse> {
    const query = new URLSearchParams();
    if (params?.page) query.set("page", params.page.toString());
    if (params?.page_size) query.set("page_size", params.page_size.toString());
    if (params?.opportunity_type) query.set("opportunity_type", params.opportunity_type);
    if (params?.is_remote !== undefined) query.set("is_remote", params.is_remote.toString());
    if (params?.research_area) query.set("research_area", params.research_area);

    const qs = query.toString() ? `?${query.toString()}` : "";
    return this.request<OpportunityListResponse>(`/api/v1/opportunities${qs}`);
  }

  async getOpportunity(id: string | number): Promise<OpportunityDetailedResponse> {
    return this.request<OpportunityDetailedResponse>(`/api/v1/opportunities/${id}`);
  }

  async searchOpportunities(q: string): Promise<{ query: string; total: number; results: OpportunityListItem[] }> {
    return this.request(`/api/v1/search?q=${encodeURIComponent(q)}`);
  }

  async discoverInteractive(query: string, maxCandidates: number = 5): Promise<InteractiveDiscoveryResponse> {
    return this.request<InteractiveDiscoveryResponse>("/api/v1/opportunities/discover-interactive", {
      method: "POST",
      body: JSON.stringify({ query, max_candidates: maxCandidates }),
    });
  }

  // ==========================================
  // Matches, Grounded Evidence & Action Plans
  // ==========================================

  async listMatches(): Promise<MatchSummaryItem[]> {
    return this.request<MatchSummaryItem[]>("/api/v1/matches");
  }

  async calculateMatch(opportunityId: number): Promise<MatchDetailResponse> {
    return this.request<MatchDetailResponse>("/api/v1/matches/calculate", {
      method: "POST",
      body: JSON.stringify({ opportunity_id: opportunityId }),
    });
  }

  async getMatchDetail(matchId: string): Promise<MatchDetailResponse> {
    return this.request<MatchDetailResponse>(`/api/v1/matches/${matchId}`);
  }

  async getMatchGaps(matchId: string): Promise<GapItem[]> {
    return this.request<GapItem[]>(`/api/v1/matches/${matchId}/gaps`);
  }

  async getMatchActionPlan(matchId: string): Promise<ActionPlanResponse> {
    return this.request<ActionPlanResponse>(`/api/v1/matches/${matchId}/action-plan`);
  }

  async updateActionPlanStep(planId: string, stepId: string, status: "COMPLETED" | "PENDING"): Promise<ActionPlanResponse> {
    return this.request<ActionPlanResponse>(`/api/v1/action-plans/${planId}`, {
      method: "PATCH",
      body: JSON.stringify({ step_id: stepId, status }),
    });
  }

  // ==========================================
  // Outreach Drafting & Human Approval Gate
  // ==========================================

  async listOutreachDrafts(statusFilter?: string, opportunityId?: number): Promise<OutreachDraftItem[]> {
    const query = new URLSearchParams();
    if (statusFilter) query.set("status", statusFilter);
    if (opportunityId) query.set("opportunity_id", opportunityId.toString());
    const qs = query.toString() ? `?${query.toString()}` : "";
    return this.request<OutreachDraftItem[]>(`/api/v1/outreach/drafts${qs}`);
  }

  async generateOutreachDraft(matchId: string, tone: string = "PROFESSIONAL_ACADEMIC"): Promise<OutreachDraftItem> {
    return this.request<OutreachDraftItem>("/api/v1/outreach/drafts/generate", {
      method: "POST",
      body: JSON.stringify({ match_id: matchId, tone }),
    });
  }

  async getOutreachDraft(draftId: string): Promise<OutreachDraftItem> {
    return this.request<OutreachDraftItem>(`/api/v1/outreach/drafts/${draftId}`);
  }

  async editOutreachDraft(draftId: string, subject: string, body: string): Promise<OutreachDraftItem> {
    return this.request<OutreachDraftItem>(`/api/v1/outreach/drafts/${draftId}`, {
      method: "PATCH",
      body: JSON.stringify({ subject, body }),
    });
  }

  async approveOutreachDraft(draftId: string, notes?: string): Promise<OutreachApprovalResponse> {
    return this.request<OutreachApprovalResponse>(`/api/v1/outreach/drafts/${draftId}/approve`, {
      method: "POST",
      body: JSON.stringify({ notes }),
    });
  }

  // ==========================================
  // AI & External Services Health
  // ==========================================

  async getAIStatus(refresh: boolean = false): Promise<AIStatus> {
    return this.request<AIStatus>(`/api/v1/ai/status?refresh=${refresh}`);
  }

  async listAIProviders(): Promise<AIProviderStatus[]> {
    return this.request<AIProviderStatus[]>("/api/v1/ai/providers");
  }

  async probeAIHealth(): Promise<Record<string, string>> {
    return this.request<Record<string, string>>("/api/v1/ai/health/probe", {
      method: "POST",
    });
  }

  async getIntegrationsOverview(refresh: boolean = false): Promise<IntegrationOverview> {
    return this.request<IntegrationOverview>(`/api/v1/integrations?refresh=${refresh}`);
  }

  async listIntegrationProviders(): Promise<IntegrationProviderStatus[]> {
    return this.request<IntegrationProviderStatus[]>("/api/v1/integrations/providers");
  }

  async probeIntegrationsHealth(): Promise<Record<string, string>> {
    return this.request<Record<string, string>>("/api/v1/integrations/health/probe", {
      method: "POST",
    });
  }
}

export const api = new TayoApiClient();
