'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  HiOutlineUsers, HiOutlineSearch, HiOutlineChartBar, HiOutlineChatAlt2,
  HiOutlineCalendar, HiOutlineDocumentReport, HiOutlineCurrencyDollar,
  HiOutlineViewBoards, HiOutlineCheck, HiOutlineX,
  HiOutlineChevronRight, HiOutlineChevronDown, HiOutlineBriefcase,
  HiOutlineLocationMarker, HiOutlineClock, HiOutlineMail,
  HiOutlineExclamation, HiOutlineInformationCircle, HiOutlineStar,
  HiOutlineArrowRight, HiOutlineTrendingUp
} from 'react-icons/hi'
import { Loader2 } from 'lucide-react'

// ────────────────────────── CONSTANTS ──────────────────────────

const AGENT_IDS = {
  SOURCING: '699fea426a8736cf5c882869',
  MATCHING: '699fea422f2d2960b9e2854f',
  EVALUATION: '699fea4243916312e1f047f0',
  SCHEDULER: '699fea602f2d2960b9e28559',
  ANALYSIS: '699fea7060c6ee660b2b0c8a',
  COMPENSATION: '699fea447bf6b8522023833f',
  PIPELINE: '699fea4410134bfe58ea5fa9',
}

const AGENT_INFO = [
  { id: AGENT_IDS.SOURCING, name: 'Candidate Sourcing', purpose: 'Web search for candidates via Perplexity' },
  { id: AGENT_IDS.MATCHING, name: 'Candidate Matching', purpose: 'Rank & match candidates to JD via GPT-4.1' },
  { id: AGENT_IDS.EVALUATION, name: 'Candidate Evaluation', purpose: 'Chat-based screening via GPT-4.1' },
  { id: AGENT_IDS.SCHEDULER, name: 'Interview Scheduler', purpose: 'Google Calendar + Gmail scheduling via GPT-4.1' },
  { id: AGENT_IDS.ANALYSIS, name: 'Interview Analysis', purpose: 'Deep interview evaluation via Claude Sonnet' },
  { id: AGENT_IDS.COMPENSATION, name: 'Compensation Negotiation', purpose: 'Salary negotiation via Perplexity' },
  { id: AGENT_IDS.PIPELINE, name: 'Pipeline Status', purpose: 'Pipeline health analytics via GPT-4.1' },
]

type TabType = 'dashboard' | 'sourcing' | 'matching' | 'evaluation' | 'scheduling' | 'analysis' | 'compensation'

type PipelineStage = 'sourced' | 'matched' | 'screened' | 'scheduled' | 'interviewed' | 'offer' | 'hired'

interface Candidate {
  id: string
  name: string
  current_title: string
  current_company: string
  skills: string[]
  experience_years: number
  location: string
  profile_summary: string
  relevance_score: number
  source: string
  stage: PipelineStage
  fit_score?: number
  matching_skills?: string[]
  missing_skills?: string[]
  match_reasoning?: string
  recommendation?: string
  experience_alignment?: string
  rank?: number
}

interface ChatMessage {
  role: 'user' | 'agent'
  content: string
  timestamp: string
}

// ────────────────────────── SAMPLE DATA ──────────────────────────

const SAMPLE_CANDIDATES: Candidate[] = [
  { id: '1', name: 'Sarah Chen', current_title: 'Senior Full Stack Engineer', current_company: 'Stripe', skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'AWS'], experience_years: 7, location: 'San Francisco, CA', profile_summary: 'Full stack engineer with deep payments infrastructure experience. Led team of 5 on Stripe Checkout redesign.', relevance_score: 92, source: 'LinkedIn', stage: 'sourced' },
  { id: '2', name: 'Marcus Johnson', current_title: 'Staff Software Engineer', current_company: 'Google', skills: ['Python', 'Go', 'Kubernetes', 'Machine Learning', 'GCP'], experience_years: 10, location: 'Seattle, WA', profile_summary: 'Staff engineer on Google Cloud Platform team specializing in distributed systems and ML pipelines.', relevance_score: 88, source: 'GitHub', stage: 'matched', fit_score: 85, matching_skills: ['Python', 'Go', 'Kubernetes'], missing_skills: ['React'], match_reasoning: 'Strong backend and infra skills, minor frontend gap.', recommendation: 'Advance', rank: 1 },
  { id: '3', name: 'Priya Patel', current_title: 'Engineering Manager', current_company: 'Coinbase', skills: ['Java', 'React', 'Leadership', 'System Design', 'AWS'], experience_years: 12, location: 'New York, NY', profile_summary: 'Engineering manager with hands-on architecture experience. Built Coinbase trading engine from scratch.', relevance_score: 95, source: 'Referral', stage: 'screened' },
  { id: '4', name: 'Alex Rivera', current_title: 'Backend Engineer', current_company: 'Netflix', skills: ['Java', 'Spring Boot', 'Kafka', 'Cassandra', 'Microservices'], experience_years: 6, location: 'Los Angeles, CA', profile_summary: 'Backend engineer focused on streaming data pipelines and microservices architecture at Netflix.', relevance_score: 80, source: 'LinkedIn', stage: 'scheduled' },
  { id: '5', name: 'Emma Watson', current_title: 'DevOps Lead', current_company: 'Shopify', skills: ['Terraform', 'Docker', 'AWS', 'CI/CD', 'Python'], experience_years: 8, location: 'Toronto, CA', profile_summary: 'DevOps lead managing infrastructure for high-traffic e-commerce platform. Expert in cloud-native deployments.', relevance_score: 76, source: 'Stack Overflow', stage: 'interviewed' },
]

// ────────────────────────── HELPERS ──────────────────────────

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function getScoreColor(score: number) {
  if (score >= 80) return 'bg-emerald-100 text-emerald-700 border-emerald-200'
  if (score >= 60) return 'bg-amber-100 text-amber-700 border-amber-200'
  return 'bg-red-100 text-red-700 border-red-200'
}

function getScoreBarColor(score: number) {
  if (score >= 80) return 'bg-emerald-500'
  if (score >= 60) return 'bg-amber-500'
  return 'bg-red-500'
}

function getSeverityColor(severity: string) {
  const s = (severity ?? '').toLowerCase()
  if (s === 'high' || s === 'critical') return 'bg-red-100 text-red-700 border-red-200'
  if (s === 'medium') return 'bg-amber-100 text-amber-700 border-amber-200'
  return 'bg-blue-100 text-blue-700 border-blue-200'
}

const STAGES: { key: PipelineStage; label: string }[] = [
  { key: 'sourced', label: 'Sourced' },
  { key: 'matched', label: 'Matched' },
  { key: 'screened', label: 'Screened' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'interviewed', label: 'Interviewed' },
  { key: 'offer', label: 'Offer' },
  { key: 'hired', label: 'Hired' },
]

function parseAgentResult(result: any): any {
  if (!result) return {}
  if (typeof result === 'string') {
    try { return JSON.parse(result) } catch { return { text: result } }
  }
  return result
}

// ────────────────────────── ERROR BOUNDARY ──────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ────────────────────────── SIDEBAR NAV ──────────────────────────

function SidebarNav({ activeTab, onTabChange, activeAgentId }: { activeTab: TabType; onTabChange: (t: TabType) => void; activeAgentId: string | null }) {
  const tabs: { key: TabType; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <HiOutlineViewBoards className="w-5 h-5" /> },
    { key: 'sourcing', label: 'Sourcing', icon: <HiOutlineSearch className="w-5 h-5" /> },
    { key: 'matching', label: 'Matching', icon: <HiOutlineChartBar className="w-5 h-5" /> },
    { key: 'evaluation', label: 'Evaluation', icon: <HiOutlineChatAlt2 className="w-5 h-5" /> },
    { key: 'scheduling', label: 'Scheduling', icon: <HiOutlineCalendar className="w-5 h-5" /> },
    { key: 'analysis', label: 'Analysis', icon: <HiOutlineDocumentReport className="w-5 h-5" /> },
    { key: 'compensation', label: 'Compensation', icon: <HiOutlineCurrencyDollar className="w-5 h-5" /> },
  ]

  return (
    <div className="w-64 h-screen flex flex-col border-r border-border bg-card/80 backdrop-blur-md">
      <div className="p-5 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
            <HiOutlineBriefcase className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-foreground leading-tight">Talent Acquisition</h1>
            <p className="text-[11px] text-muted-foreground">Command Center</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => onTabChange(t.key)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${activeTab === t.key ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      <div className="p-3 border-t border-border">
        <div className="bg-secondary/60 rounded-xl p-3">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Agent Status</p>
          {activeAgentId ? (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs text-foreground font-medium">{AGENT_INFO.find(a => a.id === activeAgentId)?.name ?? 'Processing'}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-muted-foreground/30" />
              <span className="text-xs text-muted-foreground">Idle</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ────────────────────────── DASHBOARD SCREEN ──────────────────────────

function DashboardScreen({ candidates, onCallPipeline, pipelineLoading, pipelineData, activeAgentId }: {
  candidates: Candidate[]
  onCallPipeline: () => void
  pipelineLoading: boolean
  pipelineData: any
  activeAgentId: string | null
}) {
  const stageCounts = STAGES.map(s => ({
    ...s,
    count: candidates.filter(c => c.stage === s.key).length
  }))
  const totalCandidates = candidates.length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Pipeline Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1">Overview of your recruitment pipeline</p>
        </div>
        <Button onClick={onCallPipeline} disabled={pipelineLoading} className="gap-2">
          {pipelineLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <HiOutlineTrendingUp className="w-4 h-4" />}
          Analyze Pipeline
        </Button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Total Candidates</p>
                <p className="text-2xl font-bold mt-1">{totalCandidates}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <HiOutlineUsers className="w-5 h-5 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">In Screening</p>
                <p className="text-2xl font-bold mt-1">{candidates.filter(c => c.stage === 'screened').length}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                <HiOutlineChatAlt2 className="w-5 h-5 text-amber-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Interviews Set</p>
                <p className="text-2xl font-bold mt-1">{candidates.filter(c => c.stage === 'scheduled' || c.stage === 'interviewed').length}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                <HiOutlineCalendar className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Offers / Hired</p>
                <p className="text-2xl font-bold mt-1">{candidates.filter(c => c.stage === 'offer' || c.stage === 'hired').length}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                <HiOutlineCheck className="w-5 h-5 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Kanban Pipeline */}
      <Card className="backdrop-blur-md bg-card/80 border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Pipeline Board</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {stageCounts.map(stage => (
              <div key={stage.key} className="min-w-[160px] flex-1">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{stage.label}</span>
                  <Badge variant="secondary" className="text-[10px] h-5">{stage.count}</Badge>
                </div>
                <div className="space-y-2 min-h-[80px] bg-secondary/30 rounded-xl p-2">
                  {candidates.filter(c => c.stage === stage.key).map(cand => (
                    <div key={cand.id} className="bg-card rounded-lg p-2.5 border border-border/50 shadow-sm">
                      <p className="text-xs font-semibold truncate">{cand.name}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{cand.current_title}</p>
                      <div className="flex items-center gap-1 mt-1">
                        <div className={`h-1.5 w-1.5 rounded-full ${cand.relevance_score >= 80 ? 'bg-emerald-500' : cand.relevance_score >= 60 ? 'bg-amber-500' : 'bg-red-500'}`} />
                        <span className="text-[10px] text-muted-foreground">{cand.relevance_score}%</span>
                      </div>
                    </div>
                  ))}
                  {candidates.filter(c => c.stage === stage.key).length === 0 && (
                    <p className="text-[10px] text-muted-foreground text-center py-4">No candidates</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Pipeline Analysis Results */}
      {pipelineData && (
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <HiOutlineTrendingUp className="w-4 h-4" />
              Pipeline Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {pipelineData?.overall_health && (
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Overall Health:</span>
                <Badge className={getScoreColor(pipelineData.overall_health === 'healthy' || pipelineData.overall_health === 'good' ? 85 : 50)}>{pipelineData.overall_health}</Badge>
              </div>
            )}
            {pipelineData?.pipeline_summary?.total_candidates != null && (
              <p className="text-sm text-muted-foreground">Total pipeline candidates: <strong>{pipelineData.pipeline_summary.total_candidates}</strong></p>
            )}
            {Array.isArray(pipelineData?.pipeline_summary?.stages) && pipelineData.pipeline_summary.stages.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Stage Breakdown</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {pipelineData.pipeline_summary.stages.map((s: any, i: number) => (
                    <div key={i} className="flex items-center justify-between bg-secondary/40 rounded-lg px-3 py-2">
                      <span className="text-sm font-medium">{s?.stage_name ?? 'Unknown'}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-[10px]">{s?.candidate_count ?? 0}</Badge>
                        {s?.conversion_rate && <span className="text-[10px] text-muted-foreground">{s.conversion_rate}</span>}
                        {s?.avg_time_in_stage && <span className="text-[10px] text-muted-foreground">{s.avg_time_in_stage}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {Array.isArray(pipelineData?.bottlenecks) && pipelineData.bottlenecks.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Bottlenecks</p>
                <div className="space-y-2">
                  {pipelineData.bottlenecks.map((b: any, i: number) => (
                    <div key={i} className="flex items-start gap-2 bg-red-50 rounded-lg px-3 py-2 border border-red-100">
                      <HiOutlineExclamation className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium">{b?.stage ?? ''}: {b?.issue ?? ''}</p>
                        {b?.severity && <Badge className={`${getSeverityColor(b.severity)} text-[10px] mt-1`}>{b.severity}</Badge>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {Array.isArray(pipelineData?.risk_alerts) && pipelineData.risk_alerts.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Risk Alerts</p>
                <div className="space-y-1">
                  {pipelineData.risk_alerts.map((r: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 text-sm">
                      <HiOutlineExclamation className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {Array.isArray(pipelineData?.recommendations) && pipelineData.recommendations.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Recommendations</p>
                <div className="space-y-1">
                  {pipelineData.recommendations.map((r: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 text-sm">
                      <HiOutlineInformationCircle className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Agent Info */}
      <Card className="backdrop-blur-md bg-card/80 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Powered by 7 AI Agents</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {AGENT_INFO.map(a => (
              <div key={a.id} className="flex items-center gap-2 py-1.5">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === a.id ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/25'}`} />
                <div className="min-w-0">
                  <p className="text-xs font-medium truncate">{a.name}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{a.purpose}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ────────────────────────── SOURCING SCREEN ──────────────────────────

function SourcingScreen({ onCandidatesSourced, loading, setLoading, setActiveAgentId, statusMsg, setStatusMsg }: {
  onCandidatesSourced: (c: Candidate[]) => void
  loading: boolean
  setLoading: (l: boolean) => void
  setActiveAgentId: (id: string | null) => void
  statusMsg: string
  setStatusMsg: (m: string) => void
}) {
  const [jd, setJd] = useState('')
  const [skillTags, setSkillTags] = useState('')
  const [expMin, setExpMin] = useState('')
  const [expMax, setExpMax] = useState('')
  const [location, setLocation] = useState('')
  const [sourcedResults, setSourcedResults] = useState<any>(null)

  const handleSource = async () => {
    if (!jd.trim()) { setStatusMsg('Please enter a job description.'); return }
    setLoading(true)
    setActiveAgentId(AGENT_IDS.SOURCING)
    setStatusMsg('Sourcing candidates from the web...')
    try {
      const message = `Find candidates for this role:\n\nJob Description: ${jd}\n\nRequired Skills: ${skillTags || 'Not specified'}\nExperience Range: ${expMin || '0'}-${expMax || '15'} years\nLocation: ${location || 'Any'}\n\nReturn a list of 5-10 candidates with their details.`
      const result = await callAIAgent(message, AGENT_IDS.SOURCING)
      if (result.success && result?.response?.result) {
        const data = parseAgentResult(result.response.result)
        setSourcedResults(data)
        const cands = Array.isArray(data?.candidates) ? data.candidates : []
        const mapped: Candidate[] = cands.map((c: any, i: number) => ({
          id: `src-${Date.now()}-${i}`,
          name: c?.name ?? 'Unknown',
          current_title: c?.current_title ?? '',
          current_company: c?.current_company ?? '',
          skills: Array.isArray(c?.skills) ? c.skills : [],
          experience_years: c?.experience_years ?? 0,
          location: c?.location ?? '',
          profile_summary: c?.profile_summary ?? '',
          relevance_score: c?.relevance_score ?? 0,
          source: c?.source ?? 'Web',
          stage: 'sourced' as PipelineStage,
        }))
        if (mapped.length > 0) {
          onCandidatesSourced(mapped)
          setStatusMsg(`Found ${mapped.length} candidates successfully.`)
        } else {
          setStatusMsg('No candidates found. Try adjusting your search criteria.')
        }
      } else {
        setStatusMsg(`Error: ${result?.error ?? 'Failed to source candidates.'}`)
      }
    } catch (err) {
      setStatusMsg('Network error occurred while sourcing candidates.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Candidate Sourcing</h2>
        <p className="text-sm text-muted-foreground mt-1">Search the web for top talent matching your requirements</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Form */}
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Job Requirements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="text-sm font-medium">Job Description *</Label>
              <Textarea placeholder="Paste the full job description here..." value={jd} onChange={e => setJd(e.target.value)} className="mt-1.5 min-h-[150px]" />
            </div>
            <div>
              <Label className="text-sm font-medium">Skill Tags</Label>
              <Input placeholder="e.g. React, Python, AWS (comma-separated)" value={skillTags} onChange={e => setSkillTags(e.target.value)} className="mt-1.5" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium">Min Experience (yrs)</Label>
                <Input type="number" placeholder="0" value={expMin} onChange={e => setExpMin(e.target.value)} className="mt-1.5" />
              </div>
              <div>
                <Label className="text-sm font-medium">Max Experience (yrs)</Label>
                <Input type="number" placeholder="15" value={expMax} onChange={e => setExpMax(e.target.value)} className="mt-1.5" />
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium">Location Preference</Label>
              <Input placeholder="e.g. San Francisco, Remote" value={location} onChange={e => setLocation(e.target.value)} className="mt-1.5" />
            </div>
            <Button onClick={handleSource} disabled={loading} className="w-full gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <HiOutlineSearch className="w-4 h-4" />}
              {loading ? 'Sourcing Candidates...' : 'Source Candidates'}
            </Button>
            {statusMsg && (
              <p className={`text-sm ${statusMsg.startsWith('Error') ? 'text-destructive' : 'text-muted-foreground'}`}>{statusMsg}</p>
            )}
          </CardContent>
        </Card>

        {/* Results */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Sourced Candidates</h3>
            {sourcedResults?.total_found != null && (
              <Badge variant="secondary">{sourcedResults.total_found} found</Badge>
            )}
          </div>

          {sourcedResults?.search_summary && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardContent className="p-3">
                <div className="text-sm text-muted-foreground">{renderMarkdown(sourcedResults.search_summary)}</div>
              </CardContent>
            </Card>
          )}

          {loading && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardContent className="p-6 flex flex-col items-center gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Searching for candidates across multiple sources...</p>
              </CardContent>
            </Card>
          )}

          {!loading && !sourcedResults && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardContent className="p-8 text-center">
                <HiOutlineSearch className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No candidates sourced yet. Paste a job description and click Source Candidates to get started.</p>
              </CardContent>
            </Card>
          )}

          {!loading && Array.isArray(sourcedResults?.candidates) && (
            <ScrollArea className="h-[500px]">
              <div className="space-y-3 pr-3">
                {sourcedResults.candidates.map((c: any, i: number) => (
                  <Card key={i} className="backdrop-blur-md bg-card/80 border-border/50 hover:shadow-md transition-shadow">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="text-sm font-semibold">{c?.name ?? 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground">{c?.current_title ?? ''} at {c?.current_company ?? ''}</p>
                        </div>
                        <Badge className={`${getScoreColor(c?.relevance_score ?? 0)} text-[10px]`}>{c?.relevance_score ?? 0}%</Badge>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground mb-2">
                        {c?.location && <span className="flex items-center gap-1"><HiOutlineLocationMarker className="w-3 h-3" />{c.location}</span>}
                        {c?.experience_years != null && <span className="flex items-center gap-1"><HiOutlineClock className="w-3 h-3" />{c.experience_years} yrs</span>}
                        {c?.source && <span className="flex items-center gap-1"><HiOutlineArrowRight className="w-3 h-3" />{c.source}</span>}
                      </div>
                      {Array.isArray(c?.skills) && c.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          {c.skills.map((s: string, si: number) => (
                            <Badge key={si} variant="secondary" className="text-[10px] px-1.5 py-0">{s}</Badge>
                          ))}
                        </div>
                      )}
                      {c?.profile_summary && <p className="text-xs text-muted-foreground line-clamp-2">{c.profile_summary}</p>}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
    </div>
  )
}

// ────────────────────────── MATCHING SCREEN ──────────────────────────

function MatchingScreen({ candidates, onAdvance, loading, setLoading, setActiveAgentId, statusMsg, setStatusMsg }: {
  candidates: Candidate[]
  onAdvance: (ids: string[]) => void
  loading: boolean
  setLoading: (l: boolean) => void
  setActiveAgentId: (id: string | null) => void
  statusMsg: string
  setStatusMsg: (m: string) => void
}) {
  const [matchResults, setMatchResults] = useState<any>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null)
  const sourcedCandidates = candidates.filter(c => c.stage === 'sourced')

  const handleMatch = async () => {
    if (sourcedCandidates.length === 0) { setStatusMsg('No sourced candidates to match. Go to Sourcing first.'); return }
    setLoading(true)
    setActiveAgentId(AGENT_IDS.MATCHING)
    setStatusMsg('Matching and ranking candidates against job requirements...')
    try {
      const candidateList = sourcedCandidates.map(c => `- ${c.name}: ${c.current_title} at ${c.current_company}, Skills: ${c.skills.join(', ')}, ${c.experience_years} yrs exp, ${c.location}`).join('\n')
      const message = `Rank and match these candidates for the role:\n\nCandidates:\n${candidateList}\n\nEvaluate fit scores, matching skills, missing skills, and provide recommendations.`
      const result = await callAIAgent(message, AGENT_IDS.MATCHING)
      if (result.success && result?.response?.result) {
        const data = parseAgentResult(result.response.result)
        setMatchResults(data)
        setStatusMsg(`Successfully ranked ${data?.total_evaluated ?? 0} candidates.`)
      } else {
        setStatusMsg(`Error: ${result?.error ?? 'Failed to match candidates.'}`)
      }
    } catch (err) {
      setStatusMsg('Network error occurred while matching candidates.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const handleAdvance = () => {
    if (selectedIds.length === 0) { setStatusMsg('Select candidates to advance.'); return }
    onAdvance(selectedIds)
    setSelectedIds([])
    setStatusMsg(`Advanced ${selectedIds.length} candidate(s) to screening.`)
  }

  const toggleSelect = (idx: number) => {
    const id = `match-${idx}`
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Candidate Matching</h2>
          <p className="text-sm text-muted-foreground mt-1">Rank candidates against job requirements using AI</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{sourcedCandidates.length} sourced</Badge>
          <Button onClick={handleMatch} disabled={loading || sourcedCandidates.length === 0} className="gap-2">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <HiOutlineChartBar className="w-4 h-4" />}
            {loading ? 'Matching...' : 'Match & Rank'}
          </Button>
        </div>
      </div>

      {statusMsg && <p className={`text-sm ${statusMsg.startsWith('Error') ? 'text-destructive' : 'text-muted-foreground'}`}>{statusMsg}</p>}

      {loading && (
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardContent className="p-8 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Evaluating candidate fit against job requirements...</p>
          </CardContent>
        </Card>
      )}

      {!loading && !matchResults && (
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardContent className="p-8 text-center">
            <HiOutlineChartBar className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{sourcedCandidates.length > 0 ? 'Click "Match & Rank" to evaluate candidates against the job requirements.' : 'No sourced candidates yet. Go to Sourcing first to find candidates.'}</p>
          </CardContent>
        </Card>
      )}

      {!loading && matchResults && (
        <div className="space-y-4">
          {matchResults?.matching_summary && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardContent className="p-4">
                <div className="text-sm">{renderMarkdown(matchResults.matching_summary)}</div>
              </CardContent>
            </Card>
          )}

          {Array.isArray(matchResults?.ranked_candidates) && matchResults.ranked_candidates.length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{matchResults.ranked_candidates.length} candidates ranked</p>
                <Button variant="outline" size="sm" onClick={handleAdvance} disabled={selectedIds.length === 0} className="gap-1">
                  <HiOutlineArrowRight className="w-3.5 h-3.5" />
                  Advance Selected ({selectedIds.length})
                </Button>
              </div>
              <div className="space-y-3">
                {matchResults.ranked_candidates.map((c: any, i: number) => {
                  const isExpanded = expandedIdx === i
                  const isSelected = selectedIds.includes(`match-${i}`)
                  return (
                    <Card key={i} className={`backdrop-blur-md bg-card/80 border-border/50 transition-all ${isSelected ? 'ring-2 ring-primary/40' : ''}`}>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                          <Checkbox checked={isSelected} onCheckedChange={() => toggleSelect(i)} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-1">
                              <Badge variant="outline" className="text-[10px] px-1.5">#{c?.rank ?? (i + 1)}</Badge>
                              <p className="text-sm font-semibold">{c?.name ?? 'Unknown'}</p>
                              <Badge className={`${getScoreColor(c?.fit_score ?? 0)} text-[10px]`}>{c?.fit_score ?? 0}%</Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              {c?.recommendation && (
                                <Badge variant="secondary" className="text-[10px]">{c.recommendation}</Badge>
                              )}
                              {c?.experience_alignment && (
                                <span className="text-[10px] text-muted-foreground">{c.experience_alignment}</span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1 mb-1">
                              {Array.isArray(c?.matching_skills) && c.matching_skills.map((s: string, si: number) => (
                                <Badge key={si} className="bg-emerald-100 text-emerald-700 border-emerald-200 text-[10px] px-1.5 py-0">{s}</Badge>
                              ))}
                              {Array.isArray(c?.missing_skills) && c.missing_skills.map((s: string, si: number) => (
                                <Badge key={`m-${si}`} className="bg-red-100 text-red-600 border-red-200 text-[10px] px-1.5 py-0">{s}</Badge>
                              ))}
                            </div>
                          </div>
                          <button onClick={() => setExpandedIdx(isExpanded ? null : i)} className="p-1 rounded-lg hover:bg-secondary transition-colors">
                            {isExpanded ? <HiOutlineChevronDown className="w-4 h-4" /> : <HiOutlineChevronRight className="w-4 h-4" />}
                          </button>
                        </div>
                        {isExpanded && c?.match_reasoning && (
                          <div className="mt-3 pt-3 border-t border-border/50">
                            <p className="text-xs font-semibold text-muted-foreground mb-1">Match Reasoning</p>
                            <div className="text-sm text-foreground/80">{renderMarkdown(c.match_reasoning)}</div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ────────────────────────── EVALUATION SCREEN ──────────────────────────

function EvaluationScreen({ candidates, loading, setLoading, setActiveAgentId, statusMsg, setStatusMsg }: {
  candidates: Candidate[]
  loading: boolean
  setLoading: (l: boolean) => void
  setActiveAgentId: (id: string | null) => void
  statusMsg: string
  setStatusMsg: (m: string) => void
}) {
  const screenableCandidates = candidates.filter(c => c.stage === 'matched' || c.stage === 'screened')
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [userInput, setUserInput] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [screeningReport, setScreeningReport] = useState<any>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const startScreening = async (cand: Candidate) => {
    setSelectedCandidate(cand)
    const sid = `eval-${Date.now()}`
    setSessionId(sid)
    setMessages([])
    setScreeningReport(null)
    setLoading(true)
    setActiveAgentId(AGENT_IDS.EVALUATION)
    setStatusMsg('Starting screening conversation...')
    try {
      const message = `Begin a technical screening interview for candidate: ${cand.name}, currently ${cand.current_title} at ${cand.current_company}. Skills: ${cand.skills.join(', ')}. Experience: ${cand.experience_years} years. Ask the first screening question.`
      const result = await callAIAgent(message, AGENT_IDS.EVALUATION, { session_id: sid })
      if (result.success && result?.response?.result) {
        const data = parseAgentResult(result.response.result)
        const agentMsg = data?.message ?? data?.text ?? 'Screening started. Please provide candidate responses.'
        setMessages([{ role: 'agent', content: agentMsg, timestamp: new Date().toISOString() }])
        setStatusMsg('')
      } else {
        setStatusMsg(`Error: ${result?.error ?? 'Failed to start screening.'}`)
      }
    } catch (err) {
      setStatusMsg('Network error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const sendMessage = async () => {
    if (!userInput.trim() || !selectedCandidate) return
    const newMsg: ChatMessage = { role: 'user', content: userInput, timestamp: new Date().toISOString() }
    setMessages(prev => [...prev, newMsg])
    setUserInput('')
    setLoading(true)
    setActiveAgentId(AGENT_IDS.EVALUATION)
    try {
      const result = await callAIAgent(userInput, AGENT_IDS.EVALUATION, { session_id: sessionId })
      if (result.success && result?.response?.result) {
        const data = parseAgentResult(result.response.result)
        const agentMsg = data?.message ?? data?.text ?? ''
        if (agentMsg) {
          setMessages(prev => [...prev, { role: 'agent', content: agentMsg, timestamp: new Date().toISOString() }])
        }
        if (data?.is_complete && data?.screening_report) {
          setScreeningReport(data.screening_report)
          setStatusMsg('Screening complete! Report generated.')
        }
      } else {
        setStatusMsg(`Error: ${result?.error ?? 'Failed to process response.'}`)
      }
    } catch (err) {
      setStatusMsg('Network error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Candidate Evaluation</h2>
        <p className="text-sm text-muted-foreground mt-1">AI-powered screening conversations with candidates</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Candidate Queue */}
        <Card className="backdrop-blur-md bg-card/80 border-border/50 lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Candidate Queue</CardTitle>
            <CardDescription className="text-xs">{screenableCandidates.length} candidates ready for screening</CardDescription>
          </CardHeader>
          <CardContent className="p-3">
            <ScrollArea className="h-[450px]">
              <div className="space-y-2 pr-2">
                {screenableCandidates.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-6">No candidates in the matched stage. Run Matching first.</p>
                )}
                {screenableCandidates.map(c => (
                  <button
                    key={c.id}
                    onClick={() => startScreening(c)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${selectedCandidate?.id === c.id ? 'border-primary bg-primary/5 shadow-sm' : 'border-border/50 hover:border-border hover:bg-secondary/30'}`}
                  >
                    <p className="text-sm font-semibold">{c.name}</p>
                    <p className="text-[11px] text-muted-foreground">{c.current_title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary" className="text-[10px]">{c.stage}</Badge>
                      <span className="text-[10px] text-muted-foreground">{c.experience_years} yrs</span>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Chat + Report */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="backdrop-blur-md bg-card/80 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <HiOutlineChatAlt2 className="w-4 h-4" />
                Screening Conversation
                {selectedCandidate && <Badge variant="secondary" className="text-[10px] ml-2">{selectedCandidate.name}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[350px] mb-3">
                <div className="space-y-3 pr-3">
                  {messages.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                      <HiOutlineChatAlt2 className="w-10 h-10 text-muted-foreground/30 mb-3" />
                      <p className="text-sm text-muted-foreground">Select a candidate from the queue to start a screening conversation.</p>
                    </div>
                  )}
                  {messages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-xl px-4 py-2.5 ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                        <div className="text-sm">{renderMarkdown(msg.content)}</div>
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="flex justify-start">
                      <div className="bg-secondary rounded-xl px-4 py-2.5 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm text-muted-foreground">Thinking...</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              </ScrollArea>
              <div className="flex gap-2">
                <Input
                  placeholder={selectedCandidate ? "Type the candidate's response..." : 'Select a candidate first'}
                  value={userInput}
                  onChange={e => setUserInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                  disabled={!selectedCandidate || loading}
                />
                <Button onClick={sendMessage} disabled={!selectedCandidate || loading || !userInput.trim()} size="sm" className="px-4">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <HiOutlineArrowRight className="w-4 h-4" />}
                </Button>
              </div>
              {statusMsg && <p className="text-xs text-muted-foreground mt-2">{statusMsg}</p>}
            </CardContent>
          </Card>

          {/* Screening Report */}
          {screeningReport && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <HiOutlineDocumentReport className="w-4 h-4" />
                  Screening Report
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {screeningReport?.overall_score != null && (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">Overall Score:</span>
                    <Badge className={`${getScoreColor(screeningReport.overall_score)} text-sm px-3`}>{screeningReport.overall_score}/100</Badge>
                  </div>
                )}
                {Array.isArray(screeningReport?.competency_scores) && screeningReport.competency_scores.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Competency Scores</p>
                    <div className="space-y-2">
                      {screeningReport.competency_scores.map((cs: any, i: number) => (
                        <div key={i}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm">{cs?.competency ?? 'Unknown'}</span>
                            <span className="text-xs font-medium">{cs?.score ?? 0}/100</span>
                          </div>
                          <div className="h-2 bg-secondary rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${getScoreBarColor(cs?.score ?? 0)}`} style={{ width: `${cs?.score ?? 0}%` }} />
                          </div>
                          {cs?.notes && <p className="text-[11px] text-muted-foreground mt-0.5">{cs.notes}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {Array.isArray(screeningReport?.strengths) && screeningReport.strengths.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Strengths</p>
                    <div className="space-y-1">
                      {screeningReport.strengths.map((s: string, i: number) => (
                        <div key={i} className="flex items-start gap-2 text-sm"><HiOutlineCheck className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" /><span>{s}</span></div>
                      ))}
                    </div>
                  </div>
                )}
                {Array.isArray(screeningReport?.concerns) && screeningReport.concerns.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Concerns</p>
                    <div className="space-y-1">
                      {screeningReport.concerns.map((c: string, i: number) => (
                        <div key={i} className="flex items-start gap-2 text-sm"><HiOutlineExclamation className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" /><span>{c}</span></div>
                      ))}
                    </div>
                  </div>
                )}
                {screeningReport?.evaluation_summary && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Summary</p>
                    <div className="text-sm">{renderMarkdown(screeningReport.evaluation_summary)}</div>
                  </div>
                )}
                {screeningReport?.recommendation && (
                  <div className="flex items-center gap-2 pt-2 border-t border-border/50">
                    <span className="text-sm font-medium">Recommendation:</span>
                    <Badge className={getScoreColor(screeningReport?.overall_score ?? 50)}>{screeningReport.recommendation}</Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

// ────────────────────────── SCHEDULING SCREEN ──────────────────────────

function SchedulingScreen({ loading, setLoading, setActiveAgentId, statusMsg, setStatusMsg }: {
  loading: boolean
  setLoading: (l: boolean) => void
  setActiveAgentId: (id: string | null) => void
  statusMsg: string
  setStatusMsg: (m: string) => void
}) {
  const [formData, setFormData] = useState({
    candidateName: '',
    candidateEmail: '',
    interviewerEmails: '',
    startDate: '',
    endDate: '',
    duration: '60',
    interviewType: 'Technical',
    customMessage: '',
  })
  const [scheduledEvent, setScheduledEvent] = useState<any>(null)
  const [emailsSent, setEmailsSent] = useState<any[]>([])

  const handleSchedule = async () => {
    if (!formData.candidateName || !formData.candidateEmail || !formData.interviewerEmails) {
      setStatusMsg('Please fill in candidate name, email, and interviewer emails.')
      return
    }
    setLoading(true)
    setActiveAgentId(AGENT_IDS.SCHEDULER)
    setStatusMsg('Scheduling interview and sending calendar invites...')
    try {
      const message = `Schedule an interview with the following details:
Candidate Name: ${formData.candidateName}
Candidate Email: ${formData.candidateEmail}
Interviewer Emails: ${formData.interviewerEmails}
Preferred Date Range: ${formData.startDate || 'Next available'} to ${formData.endDate || 'Within next week'}
Duration: ${formData.duration} minutes
Interview Type: ${formData.interviewType}
${formData.customMessage ? `Additional Notes: ${formData.customMessage}` : ''}

Please create a Google Calendar event and send email invitations to all participants.`
      const result = await callAIAgent(message, AGENT_IDS.SCHEDULER)
      if (result.success && result?.response?.result) {
        const data = parseAgentResult(result.response.result)
        setScheduledEvent(data?.scheduled_event ?? null)
        setEmailsSent(Array.isArray(data?.emails_sent) ? data.emails_sent : [])
        setStatusMsg(data?.message ?? 'Interview scheduled successfully!')
      } else {
        setStatusMsg(`Error: ${result?.error ?? 'Failed to schedule interview.'}`)
      }
    } catch (err) {
      setStatusMsg('Network error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Interview Scheduling</h2>
        <p className="text-sm text-muted-foreground mt-1">Schedule interviews via Google Calendar and send invitations via Gmail</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form */}
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Schedule Interview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium">Candidate Name *</Label>
                <Input placeholder="e.g. Sarah Chen" value={formData.candidateName} onChange={e => setFormData(prev => ({ ...prev, candidateName: e.target.value }))} className="mt-1.5" />
              </div>
              <div>
                <Label className="text-sm font-medium">Candidate Email *</Label>
                <Input type="email" placeholder="candidate@email.com" value={formData.candidateEmail} onChange={e => setFormData(prev => ({ ...prev, candidateEmail: e.target.value }))} className="mt-1.5" />
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium">Interviewer Emails * (comma-separated)</Label>
              <Input placeholder="interviewer1@company.com, interviewer2@company.com" value={formData.interviewerEmails} onChange={e => setFormData(prev => ({ ...prev, interviewerEmails: e.target.value }))} className="mt-1.5" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium">Start Date</Label>
                <Input type="date" value={formData.startDate} onChange={e => setFormData(prev => ({ ...prev, startDate: e.target.value }))} className="mt-1.5" />
              </div>
              <div>
                <Label className="text-sm font-medium">End Date</Label>
                <Input type="date" value={formData.endDate} onChange={e => setFormData(prev => ({ ...prev, endDate: e.target.value }))} className="mt-1.5" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium">Duration</Label>
                <Select value={formData.duration} onValueChange={v => setFormData(prev => ({ ...prev, duration: v }))}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="45">45 minutes</SelectItem>
                    <SelectItem value="60">60 minutes</SelectItem>
                    <SelectItem value="90">90 minutes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm font-medium">Interview Type</Label>
                <Select value={formData.interviewType} onValueChange={v => setFormData(prev => ({ ...prev, interviewType: v }))}>
                  <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Technical">Technical</SelectItem>
                    <SelectItem value="Behavioral">Behavioral</SelectItem>
                    <SelectItem value="Culture Fit">Culture Fit</SelectItem>
                    <SelectItem value="Final Round">Final Round</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium">Custom Message (optional)</Label>
              <Textarea placeholder="Additional notes for the invitation..." value={formData.customMessage} onChange={e => setFormData(prev => ({ ...prev, customMessage: e.target.value }))} className="mt-1.5" rows={3} />
            </div>
            <Button onClick={handleSchedule} disabled={loading} className="w-full gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <HiOutlineCalendar className="w-4 h-4" />}
              {loading ? 'Scheduling...' : 'Schedule Interview'}
            </Button>
            {statusMsg && (
              <p className={`text-sm ${statusMsg.startsWith('Error') ? 'text-destructive' : 'text-muted-foreground'}`}>{statusMsg}</p>
            )}
          </CardContent>
        </Card>

        {/* Results */}
        <div className="space-y-4">
          {!scheduledEvent && !loading && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardContent className="p-8 text-center">
                <HiOutlineCalendar className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No interviews scheduled yet. Fill in the form and click Schedule Interview.</p>
              </CardContent>
            </Card>
          )}

          {loading && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardContent className="p-8 flex flex-col items-center gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Creating calendar event and sending invitations...</p>
              </CardContent>
            </Card>
          )}

          {scheduledEvent && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50 border-emerald-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <HiOutlineCheck className="w-4 h-4 text-emerald-600" />
                  Interview Scheduled
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {scheduledEvent?.event_title && (
                  <div className="flex items-center gap-2">
                    <HiOutlineBriefcase className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{scheduledEvent.event_title}</span>
                  </div>
                )}
                {scheduledEvent?.date && (
                  <div className="flex items-center gap-2">
                    <HiOutlineCalendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">{scheduledEvent.date} {scheduledEvent?.time ? `at ${scheduledEvent.time}` : ''}</span>
                  </div>
                )}
                {scheduledEvent?.duration && (
                  <div className="flex items-center gap-2">
                    <HiOutlineClock className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">{scheduledEvent.duration}</span>
                  </div>
                )}
                {Array.isArray(scheduledEvent?.attendees) && scheduledEvent.attendees.length > 0 && (
                  <div className="flex items-start gap-2">
                    <HiOutlineUsers className="w-4 h-4 text-muted-foreground mt-0.5" />
                    <div className="flex flex-wrap gap-1">
                      {scheduledEvent.attendees.map((a: string, i: number) => (
                        <Badge key={i} variant="secondary" className="text-[10px]">{a}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                {scheduledEvent?.meeting_link && (
                  <div className="flex items-center gap-2">
                    <HiOutlineArrowRight className="w-4 h-4 text-muted-foreground" />
                    <a href={scheduledEvent.meeting_link} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">{scheduledEvent.meeting_link}</a>
                  </div>
                )}
                {scheduledEvent?.calendar_event_id && (
                  <p className="text-[10px] text-muted-foreground">Event ID: {scheduledEvent.calendar_event_id}</p>
                )}
              </CardContent>
            </Card>
          )}

          {emailsSent.length > 0 && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <HiOutlineMail className="w-4 h-4" />
                  Email Notifications
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {emailsSent.map((e: any, i: number) => (
                    <div key={i} className="flex items-center justify-between bg-secondary/30 rounded-lg px-3 py-2">
                      <span className="text-sm">{e?.recipient ?? 'Unknown'}</span>
                      <Badge className={`text-[10px] ${(e?.status ?? '').toLowerCase() === 'sent' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{e?.status ?? 'Pending'}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

// ────────────────────────── ANALYSIS SCREEN ──────────────────────────

function AnalysisScreen({ loading, setLoading, setActiveAgentId, statusMsg, setStatusMsg }: {
  loading: boolean
  setLoading: (l: boolean) => void
  setActiveAgentId: (id: string | null) => void
  statusMsg: string
  setStatusMsg: (m: string) => void
}) {
  const [candidateName, setCandidateName] = useState('')
  const [jobTitle, setJobTitle] = useState('')
  const [transcript, setTranscript] = useState('')
  const [analysisResult, setAnalysisResult] = useState<any>(null)

  const handleAnalyze = async () => {
    if (!transcript.trim()) { setStatusMsg('Please paste the interview transcript or notes.'); return }
    setLoading(true)
    setActiveAgentId(AGENT_IDS.ANALYSIS)
    setStatusMsg('Analyzing interview performance...')
    try {
      const message = `Analyze this interview transcript for candidate ${candidateName || 'Unknown'} applying for ${jobTitle || 'the role'}:\n\n${transcript}`
      const result = await callAIAgent(message, AGENT_IDS.ANALYSIS)
      if (result.success && result?.response?.result) {
        const data = parseAgentResult(result.response.result)
        setAnalysisResult(data)
        setStatusMsg('Interview analysis complete.')
      } else {
        setStatusMsg(`Error: ${result?.error ?? 'Failed to analyze interview.'}`)
      }
    } catch (err) {
      setStatusMsg('Network error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Interview Analysis</h2>
        <p className="text-sm text-muted-foreground mt-1">Deep evaluation of interview transcripts powered by Claude</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input */}
        <Card className="backdrop-blur-md bg-card/80 border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Interview Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium">Candidate Name</Label>
                <Input placeholder="e.g. Sarah Chen" value={candidateName} onChange={e => setCandidateName(e.target.value)} className="mt-1.5" />
              </div>
              <div>
                <Label className="text-sm font-medium">Job Title</Label>
                <Input placeholder="e.g. Senior Engineer" value={jobTitle} onChange={e => setJobTitle(e.target.value)} className="mt-1.5" />
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium">Interview Transcript / Notes *</Label>
              <Textarea placeholder="Paste the interview transcript, notes, or detailed feedback here..." value={transcript} onChange={e => setTranscript(e.target.value)} className="mt-1.5 min-h-[250px]" />
            </div>
            <Button onClick={handleAnalyze} disabled={loading} className="w-full gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <HiOutlineDocumentReport className="w-4 h-4" />}
              {loading ? 'Analyzing Interview...' : 'Analyze Interview'}
            </Button>
            {statusMsg && <p className={`text-sm ${statusMsg.startsWith('Error') ? 'text-destructive' : 'text-muted-foreground'}`}>{statusMsg}</p>}
          </CardContent>
        </Card>

        {/* Results */}
        <div className="space-y-4">
          {!analysisResult && !loading && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardContent className="p-8 text-center">
                <HiOutlineDocumentReport className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Paste an interview transcript and click Analyze to get a comprehensive evaluation.</p>
              </CardContent>
            </Card>
          )}

          {loading && (
            <Card className="backdrop-blur-md bg-card/80 border-border/50">
              <CardContent className="p-8 flex flex-col items-center gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Claude is analyzing the interview transcript...</p>
              </CardContent>
            </Card>
          )}

          {analysisResult && (
            <ScrollArea className="h-[600px]">
              <div className="space-y-4 pr-3">
                {/* Overall Score */}
                {analysisResult?.overall_score != null && (
                  <Card className="backdrop-blur-md bg-card/80 border-border/50">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground font-medium">Overall Score</p>
                          <p className="text-3xl font-bold mt-1">{analysisResult.overall_score}<span className="text-sm text-muted-foreground font-normal">/100</span></p>
                        </div>
                        <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${analysisResult.overall_score >= 80 ? 'bg-emerald-100' : analysisResult.overall_score >= 60 ? 'bg-amber-100' : 'bg-red-100'}`}>
                          <HiOutlineStar className={`w-7 h-7 ${analysisResult.overall_score >= 80 ? 'text-emerald-600' : analysisResult.overall_score >= 60 ? 'text-amber-600' : 'text-red-600'}`} />
                        </div>
                      </div>
                      {analysisResult?.recommendation && (
                        <Badge className={`${getScoreColor(analysisResult.overall_score)} mt-3`}>{analysisResult.recommendation}</Badge>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Competency Scores */}
                {Array.isArray(analysisResult?.competency_scores) && analysisResult.competency_scores.length > 0 && (
                  <Card className="backdrop-blur-md bg-card/80 border-border/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Competency Breakdown</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {analysisResult.competency_scores.map((cs: any, i: number) => (
                        <div key={i}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium">{cs?.dimension ?? 'Unknown'}</span>
                            <Badge className={`${getScoreColor(cs?.score ?? 0)} text-[10px]`}>{cs?.score ?? 0}/100</Badge>
                          </div>
                          <div className="h-2 bg-secondary rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all ${getScoreBarColor(cs?.score ?? 0)}`} style={{ width: `${cs?.score ?? 0}%` }} />
                          </div>
                          {cs?.evidence && <p className="text-[11px] text-muted-foreground mt-1">{cs.evidence}</p>}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}

                {/* Strengths */}
                {Array.isArray(analysisResult?.strengths) && analysisResult.strengths.length > 0 && (
                  <Card className="backdrop-blur-md bg-card/80 border-border/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm text-emerald-700">Strengths</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-1.5">
                        {analysisResult.strengths.map((s: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm"><HiOutlineCheck className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" /><span>{s}</span></div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Weaknesses */}
                {Array.isArray(analysisResult?.weaknesses) && analysisResult.weaknesses.length > 0 && (
                  <Card className="backdrop-blur-md bg-card/80 border-border/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm text-amber-700">Weaknesses</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-1.5">
                        {analysisResult.weaknesses.map((w: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm"><HiOutlineX className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" /><span>{w}</span></div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Red Flags */}
                {Array.isArray(analysisResult?.red_flags) && analysisResult.red_flags.length > 0 && (
                  <Card className="backdrop-blur-md bg-card/80 border-red-200 bg-red-50/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm text-red-700 flex items-center gap-1">
                        <HiOutlineExclamation className="w-4 h-4" />
                        Red Flags
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-1.5">
                        {analysisResult.red_flags.map((r: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-red-700"><HiOutlineExclamation className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" /><span>{r}</span></div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Narrative */}
                {analysisResult?.evaluation_narrative && (
                  <Card className="backdrop-blur-md bg-card/80 border-border/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Evaluation Narrative</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-sm">{renderMarkdown(analysisResult.evaluation_narrative)}</div>
                    </CardContent>
                  </Card>
                )}

                {/* Recommendation Justification */}
                {analysisResult?.recommendation_justification && (
                  <Card className="backdrop-blur-md bg-card/80 border-border/50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Recommendation Justification</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-sm">{renderMarkdown(analysisResult.recommendation_justification)}</div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
    </div>
  )
}

// ────────────────────────── COMPENSATION SCREEN ──────────────────────────

function CompensationScreen({ loading, setLoading, setActiveAgentId, statusMsg, setStatusMsg }: {
  loading: boolean
  setLoading: (l: boolean) => void
  setActiveAgentId: (id: string | null) => void
  statusMsg: string
  setStatusMsg: (m: string) => void
}) {
  const [formData, setFormData] = useState({
    roleTitle: '',
    candidateName: '',
    minSalary: '',
    maxSalary: '',
    candidateExpectation: '',
    includeEquity: false,
    includeBenefits: false,
  })
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [userInput, setUserInput] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [currentOffer, setCurrentOffer] = useState<any>(null)
  const [negotiationStatus, setNegotiationStatus] = useState('')
  const [marketRef, setMarketRef] = useState('')
  const [recommendation, setRecommendation] = useState('')
  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const startNegotiation = async () => {
    if (!formData.roleTitle || !formData.candidateName) {
      setStatusMsg('Please enter role title and candidate name.')
      return
    }
    const sid = `comp-${Date.now()}`
    setSessionId(sid)
    setMessages([])
    setCurrentOffer(null)
    setNegotiationStatus('')
    setMarketRef('')
    setRecommendation('')
    setLoading(true)
    setActiveAgentId(AGENT_IDS.COMPENSATION)
    setStatusMsg('Starting compensation negotiation...')
    try {
      const message = `Begin compensation negotiation for:\nRole: ${formData.roleTitle}\nCandidate: ${formData.candidateName}\nBudget Range: $${formData.minSalary || '80,000'} - $${formData.maxSalary || '150,000'}\nCandidate Expectation: ${formData.candidateExpectation || 'Not disclosed'}\nInclude Equity: ${formData.includeEquity ? 'Yes' : 'No'}\nInclude Benefits Package: ${formData.includeBenefits ? 'Yes' : 'No'}\n\nProvide initial market research and a recommended opening offer.`
      const result = await callAIAgent(message, AGENT_IDS.COMPENSATION, { session_id: sid })
      if (result.success && result?.response?.result) {
        const data = parseAgentResult(result.response.result)
        const agentMsg = data?.message ?? data?.text ?? 'Negotiation started.'
        setMessages([{ role: 'agent', content: agentMsg, timestamp: new Date().toISOString() }])
        if (data?.current_offer) setCurrentOffer(data.current_offer)
        if (data?.negotiation_status) setNegotiationStatus(data.negotiation_status)
        if (data?.market_data_reference) setMarketRef(data.market_data_reference)
        if (data?.recommendation) setRecommendation(data.recommendation)
        setStatusMsg('')
      } else {
        setStatusMsg(`Error: ${result?.error ?? 'Failed to start negotiation.'}`)
      }
    } catch (err) {
      setStatusMsg('Network error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const sendMessage = async () => {
    if (!userInput.trim()) return
    const newMsg: ChatMessage = { role: 'user', content: userInput, timestamp: new Date().toISOString() }
    setMessages(prev => [...prev, newMsg])
    setUserInput('')
    setLoading(true)
    setActiveAgentId(AGENT_IDS.COMPENSATION)
    try {
      const result = await callAIAgent(userInput, AGENT_IDS.COMPENSATION, { session_id: sessionId })
      if (result.success && result?.response?.result) {
        const data = parseAgentResult(result.response.result)
        const agentMsg = data?.message ?? data?.text ?? ''
        if (agentMsg) {
          setMessages(prev => [...prev, { role: 'agent', content: agentMsg, timestamp: new Date().toISOString() }])
        }
        if (data?.current_offer) setCurrentOffer(data.current_offer)
        if (data?.negotiation_status) setNegotiationStatus(data.negotiation_status)
        if (data?.market_data_reference) setMarketRef(data.market_data_reference)
        if (data?.recommendation) setRecommendation(data.recommendation)
      } else {
        setStatusMsg(`Error: ${result?.error ?? 'Failed to process message.'}`)
      }
    } catch (err) {
      setStatusMsg('Network error occurred.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Compensation Negotiation</h2>
        <p className="text-sm text-muted-foreground mt-1">AI-assisted salary negotiation with market data</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Config Panel */}
        <Card className="backdrop-blur-md bg-card/80 border-border/50 lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Budget Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-xs font-medium">Role Title *</Label>
              <Input placeholder="Senior Software Engineer" value={formData.roleTitle} onChange={e => setFormData(prev => ({ ...prev, roleTitle: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-medium">Candidate Name *</Label>
              <Input placeholder="Sarah Chen" value={formData.candidateName} onChange={e => setFormData(prev => ({ ...prev, candidateName: e.target.value }))} className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs font-medium">Min Salary ($)</Label>
                <Input type="number" placeholder="80000" value={formData.minSalary} onChange={e => setFormData(prev => ({ ...prev, minSalary: e.target.value }))} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs font-medium">Max Salary ($)</Label>
                <Input type="number" placeholder="150000" value={formData.maxSalary} onChange={e => setFormData(prev => ({ ...prev, maxSalary: e.target.value }))} className="mt-1" />
              </div>
            </div>
            <div>
              <Label className="text-xs font-medium">Candidate Expectation</Label>
              <Input placeholder="e.g. $130,000 base" value={formData.candidateExpectation} onChange={e => setFormData(prev => ({ ...prev, candidateExpectation: e.target.value }))} className="mt-1" />
            </div>
            <div className="flex items-center gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs">
                <Checkbox checked={formData.includeEquity} onCheckedChange={(v) => setFormData(prev => ({ ...prev, includeEquity: v === true }))} />
                Equity
              </label>
              <label className="flex items-center gap-2 text-xs">
                <Checkbox checked={formData.includeBenefits} onCheckedChange={(v) => setFormData(prev => ({ ...prev, includeBenefits: v === true }))} />
                Benefits
              </label>
            </div>
            <Button onClick={startNegotiation} disabled={loading} className="w-full gap-2" size="sm">
              {loading && messages.length === 0 ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <HiOutlineCurrencyDollar className="w-3.5 h-3.5" />}
              Start Negotiation
            </Button>
            {statusMsg && <p className="text-xs text-muted-foreground mt-1">{statusMsg}</p>}

            {/* Current Offer */}
            {currentOffer && (
              <div className="mt-3 pt-3 border-t border-border/50">
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Current Offer</p>
                {currentOffer?.base_salary && <div className="flex justify-between text-xs mb-1"><span className="text-muted-foreground">Base Salary</span><span className="font-medium">{currentOffer.base_salary}</span></div>}
                {currentOffer?.equity && <div className="flex justify-between text-xs mb-1"><span className="text-muted-foreground">Equity</span><span className="font-medium">{currentOffer.equity}</span></div>}
                {currentOffer?.signing_bonus && <div className="flex justify-between text-xs mb-1"><span className="text-muted-foreground">Signing Bonus</span><span className="font-medium">{currentOffer.signing_bonus}</span></div>}
                {currentOffer?.total_compensation && (
                  <div className="flex justify-between text-xs mt-2 pt-2 border-t border-border/30">
                    <span className="font-semibold">Total Comp</span>
                    <span className="font-bold text-primary">{currentOffer.total_compensation}</span>
                  </div>
                )}
                {Array.isArray(currentOffer?.benefits) && currentOffer.benefits.length > 0 && (
                  <div className="mt-2">
                    <p className="text-[10px] text-muted-foreground mb-1">Benefits:</p>
                    <div className="flex flex-wrap gap-1">
                      {currentOffer.benefits.map((b: string, i: number) => (
                        <Badge key={i} variant="secondary" className="text-[9px]">{b}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {negotiationStatus && (
              <div className="flex items-center gap-1.5 mt-2">
                <span className="text-[10px] text-muted-foreground">Status:</span>
                <Badge variant="secondary" className="text-[10px]">{negotiationStatus}</Badge>
              </div>
            )}
            {recommendation && (
              <div className="mt-2">
                <p className="text-[10px] text-muted-foreground mb-0.5">Recommendation:</p>
                <p className="text-xs">{recommendation}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chat */}
        <Card className="backdrop-blur-md bg-card/80 border-border/50 lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <HiOutlineCurrencyDollar className="w-4 h-4" />
              Negotiation Chat
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[420px] mb-3">
              <div className="space-y-3 pr-3">
                {messages.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <HiOutlineCurrencyDollar className="w-10 h-10 text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">Configure the budget and click Start Negotiation to begin.</p>
                  </div>
                )}
                {messages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-xl px-4 py-2.5 ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                      <div className="text-sm">{renderMarkdown(msg.content)}</div>
                    </div>
                  </div>
                ))}
                {loading && messages.length > 0 && (
                  <div className="flex justify-start">
                    <div className="bg-secondary rounded-xl px-4 py-2.5 flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm text-muted-foreground">Analyzing...</span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>

            {marketRef && (
              <div className="mb-3 p-2.5 bg-blue-50 rounded-lg border border-blue-100">
                <p className="text-[10px] font-semibold text-blue-700 uppercase mb-0.5">Market Reference</p>
                <p className="text-xs text-blue-800">{marketRef}</p>
              </div>
            )}

            <div className="flex gap-2">
              <Input
                placeholder={messages.length > 0 ? 'Continue the negotiation...' : 'Start negotiation first'}
                value={userInput}
                onChange={e => setUserInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                disabled={messages.length === 0 || loading}
              />
              <Button onClick={sendMessage} disabled={messages.length === 0 || loading || !userInput.trim()} size="sm" className="px-4">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <HiOutlineArrowRight className="w-4 h-4" />}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ────────────────────────── MAIN PAGE ──────────────────────────

export default function Page() {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard')
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [showSampleData, setShowSampleData] = useState(false)
  const [pipelineData, setPipelineData] = useState<any>(null)
  const [pipelineLoading, setPipelineLoading] = useState(false)

  const displayCandidates = showSampleData && candidates.length === 0 ? SAMPLE_CANDIDATES : candidates

  const handleCandidatesSourced = useCallback((newCandidates: Candidate[]) => {
    setCandidates(prev => [...prev, ...newCandidates])
  }, [])

  const handleAdvanceToScreening = useCallback((matchIds: string[]) => {
    // For matching screen, advance sourced candidates to 'matched'
    setCandidates(prev => prev.map(c => c.stage === 'sourced' ? { ...c, stage: 'matched' as PipelineStage } : c))
  }, [])

  const handleCallPipeline = useCallback(async () => {
    setPipelineLoading(true)
    setActiveAgentId(AGENT_IDS.PIPELINE)
    try {
      const stageInfo = STAGES.map(s => `${s.label}: ${displayCandidates.filter(c => c.stage === s.key).length} candidates`).join(', ')
      const message = `Analyze the current recruitment pipeline status:\n\nTotal candidates: ${displayCandidates.length}\nStage breakdown: ${stageInfo}\n\nProvide pipeline health assessment, bottlenecks, risk alerts, and recommendations.`
      const result = await callAIAgent(message, AGENT_IDS.PIPELINE)
      if (result.success && result?.response?.result) {
        const data = parseAgentResult(result.response.result)
        setPipelineData(data)
      }
    } catch (err) {
      // silent
    } finally {
      setPipelineLoading(false)
      setActiveAgentId(null)
    }
  }, [displayCandidates])

  // Reset status when switching tabs
  useEffect(() => { setStatusMsg('') }, [activeTab])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground" style={{ background: 'linear-gradient(135deg, hsl(160 40% 94%) 0%, hsl(180 35% 93%) 30%, hsl(160 35% 95%) 60%, hsl(140 40% 94%) 100%)' }}>
        <div className="flex h-screen overflow-hidden">
          {/* Sidebar */}
          <SidebarNav activeTab={activeTab} onTabChange={setActiveTab} activeAgentId={activeAgentId} />

          {/* Main Content */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="h-14 border-b border-border bg-card/60 backdrop-blur-md flex items-center justify-between px-6 flex-shrink-0">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-semibold tracking-tight text-foreground">Talent Acquisition Command Center</h2>
                <Separator orientation="vertical" className="h-5" />
                <Badge variant="outline" className="text-[10px] gap-1">
                  <HiOutlineBriefcase className="w-3 h-3" />
                  Active Requisition
                </Badge>
              </div>
              <div className="flex items-center gap-3">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
                <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
              </div>
            </header>

            {/* Content */}
            <main className="flex-1 overflow-y-auto p-6">
              {activeTab === 'dashboard' && (
                <DashboardScreen
                  candidates={displayCandidates}
                  onCallPipeline={handleCallPipeline}
                  pipelineLoading={pipelineLoading}
                  pipelineData={pipelineData}
                  activeAgentId={activeAgentId}
                />
              )}
              {activeTab === 'sourcing' && (
                <SourcingScreen
                  onCandidatesSourced={handleCandidatesSourced}
                  loading={loading}
                  setLoading={setLoading}
                  setActiveAgentId={setActiveAgentId}
                  statusMsg={statusMsg}
                  setStatusMsg={setStatusMsg}
                />
              )}
              {activeTab === 'matching' && (
                <MatchingScreen
                  candidates={displayCandidates}
                  onAdvance={handleAdvanceToScreening}
                  loading={loading}
                  setLoading={setLoading}
                  setActiveAgentId={setActiveAgentId}
                  statusMsg={statusMsg}
                  setStatusMsg={setStatusMsg}
                />
              )}
              {activeTab === 'evaluation' && (
                <EvaluationScreen
                  candidates={displayCandidates}
                  loading={loading}
                  setLoading={setLoading}
                  setActiveAgentId={setActiveAgentId}
                  statusMsg={statusMsg}
                  setStatusMsg={setStatusMsg}
                />
              )}
              {activeTab === 'scheduling' && (
                <SchedulingScreen
                  loading={loading}
                  setLoading={setLoading}
                  setActiveAgentId={setActiveAgentId}
                  statusMsg={statusMsg}
                  setStatusMsg={setStatusMsg}
                />
              )}
              {activeTab === 'analysis' && (
                <AnalysisScreen
                  loading={loading}
                  setLoading={setLoading}
                  setActiveAgentId={setActiveAgentId}
                  statusMsg={statusMsg}
                  setStatusMsg={setStatusMsg}
                />
              )}
              {activeTab === 'compensation' && (
                <CompensationScreen
                  loading={loading}
                  setLoading={setLoading}
                  setActiveAgentId={setActiveAgentId}
                  statusMsg={statusMsg}
                  setStatusMsg={setStatusMsg}
                />
              )}
            </main>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
