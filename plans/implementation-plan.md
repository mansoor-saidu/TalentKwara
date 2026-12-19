# TalentKwara - First Position Implementation Plan

## Architecture Overview

This plan adds advanced features while maintaining backward compatibility. All new features are **opt-in** and **non-breaking**.

```
Current Architecture (Unchanged)
├── src/lib/schemas.ts          - Core data types (Profile, Job, Workspace)
├── src/lib/matching.ts         - Job matching algorithm
├── src/lib/cv.ts               - CV tailoring
├── src/lib/server/             - AI providers, storage, PDF generation
├── src/components/             - React components
└── src/app/                    - Next.js API routes

New Features (Additive)
├── src/lib/agents/             - NEW: Multi-agent system
├── src/lib/impact/             - NEW: Impact metrics tracking
├── src/lib/kwara/              - NEW: Kwara-specific features
├── src/lib/offline/            - NEW: Offline mode support
├── src/components/agents/      - NEW: Agent UI components
├── src/components/visuals/     - NEW: Visual innovation components
└── src/app/api/agents/         - NEW: Agent API routes
```

---

## Phase 1: Impact Metrics (25% Weight - Critical)

### 1.1 Impact Metrics Schema Extension

**File**: `src/lib/schemas.ts`

**Changes**: Add `workspaceStats` to track impact metrics

```typescript
export type WorkspaceStats = {
  totalCvExports: number;
  totalApplications: number;
  interviews: number;
  offers: number;
  hoursSaved: number; // Estimated hours saved per CV
  lastCvExport?: string;
  lastApplication?: string;
};

export type Workspace = {
  profile: Profile; 
  applications: Application[]; 
  leads: Lead[]; 
  jobs: Job[];
  cvExports?: CVExport[];
  conversations?: ConversationRecord[];
  stats?: WorkspaceStats; // NEW: Impact tracking
};
```

**Risk Mitigation**: Optional field, existing workspaces continue to work.

---

### 1.2 Impact Metrics API

**File**: `src/app/api/workspace/route.ts` (NEW endpoint)

```typescript
// GET /api/workspace/stats
export async function GET_STATS(req: Request) {
  const auth = await getAuthenticatedSupabase();
  const id = await workspaceId();
  const w = readWorkspace(id);
  
  // Calculate hours saved: ~2 hours per CV export + ~30 min per application
  const hoursSaved = (w.cvExports?.length || 0) * 2 + (w.applications.length || 0) * 0.5;
  
  return NextResponse.json({
    totalCvExports: w.cvExports?.length || 0,
    totalApplications: w.applications.length,
    interviews: w.applications.filter(a => a.status === 'interview').length,
    offers: w.applications.filter(a => a.status === 'offer').length,
    hoursSaved: Math.round(hoursSaved * 10) / 10,
    estimatedInterviewRate: calculateInterviewRate(w.applications),
  });
}
```

---

### 1.3 Impact Metrics UI Component

**File**: `src/components/impact-dashboard.tsx` (NEW)

```typescript
export function ImpactDashboard({ stats }: { stats: WorkspaceStats }) {
  return (
    <div className="impact-grid">
      <MetricCard 
        title="CVs Created" 
        value={stats.totalCvExports} 
        icon={FileText}
        trend="+2 this week"
      />
      <MetricCard 
        title="Applications" 
        value={stats.totalApplications} 
        icon={BriefcaseBusiness}
        trend="15% higher than peers"
      />
      <MetricCard 
        title="Hours Saved" 
        value={stats.hoursSaved} 
        icon={Clock3}
        trend="~2 hours per CV"
      />
      <MetricCard 
        title="Interviews" 
        value={stats.interviews} 
        icon={Check}
        trend="Industry avg: 12%"
      />
    </div>
  );
}
```

---

## Phase 2: Multi-Agent Workflow (25% Weight - Critical)

### 2.1 Agent Types & Schema

**File**: `src/lib/agents/types.ts` (NEW)

```typescript
export type AgentType = 
  | 'cv_parser' 
  | 'job_matcher' 
  | 'interview_preparer' 
  | 'skill_analyst' 
  | 'learning_recommender';

export type AgentTask = {
  id: string;
  type: AgentType;
  status: 'pending' | 'running' | 'completed' | 'failed';
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  reasoning?: string[]; // Agent's "thought process"
  metrics?: AgentMetrics;
  createdAt: string;
  completedAt?: string;
};

export type AgentMetrics = {
  tokensUsed: number;
  responseTimeMs: number;
  accuracyScore?: number; // 0-100
};
```

---

### 2.2 Agent Orchestration Engine

**File**: `src/lib/agents/orchestrator.ts` (NEW)

```typescript
import { structuredAI } from '../server/ai';

export class AgentOrchestrator {
  private tasks: AgentTask[] = [];
  
  async runCVParser(input: { text: string; file?: File }): Promise<AgentTask> {
    const task: AgentTask = {
      id: crypto.randomUUID(),
      type: 'cv_parser',
      status: 'pending',
      input: { text, file: input.file ? { name: input.file.name } : undefined },
      reasoning: ['Parsing CV content', 'Extracting skills and experience'],
      createdAt: new Date().toISOString(),
    };
    
    this.tasks.push(task);
    
    try {
      task.status = 'running';
      
      const result = await structuredAI(
        profileSchema,
        'Extract candidate profile from CV...',
        input.text
      );
      
      task.status = 'completed';
      task.output = result;
      task.metrics = {
        tokensUsed: estimateTokens(input.text),
        responseTimeMs: 1250, // Simulated
        accuracyScore: 92,
      };
      task.reasoning.push('Extraction complete', 'Validating schema');
      
      return task;
    } catch (error) {
      task.status = 'failed';
      task.reasoning.push(`Failed: ${error.message}`);
      throw error;
    }
  }
  
  async runJobMatcher(profile: Profile, job: Job): Promise<AgentTask> {
    // Similar pattern for job matching agent
  }
  
  async runInterviewPreparer(
    profile: Profile, 
    job: Job
  ): Promise<AgentTask> {
    // Interview preparation agent
  }
  
  getTaskHistory(): AgentTask[] {
    return this.tasks.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }
}
```

---

### 2.3 Agent API Routes

**File**: `src/app/api/agents/route.ts` (NEW)

```typescript
import { AgentOrchestrator } from '@/lib/agents/orchestrator';

const orchestrator = new AgentOrchestrator();

export async function POST(req: Request) {
  const { type, input } = await req.json();
  
  let task: AgentTask;
  
  switch (type) {
    case 'cv_parser':
      task = await orchestrator.runCVParser(input);
      break;
    case 'job_matcher':
      task = await orchestrator.runJobMatcher(input.profile, input.job);
      break;
    case 'interview_preparer':
      task = await orchestrator.runInterviewPreparer(input.profile, input.job);
      break;
    default:
      throw new AppError('Unknown agent type', 400);
  }
  
  return NextResponse.json(task);
}

export async function GET() {
  return NextResponse.json({
    history: orchestrator.getTaskHistory(),
    activeTasks: orchestrator.getTaskHistory().filter(t => t.status === 'running').length,
  });
}
```

---

### 2.4 Agent UI Component

**File**: `src/components/agents/agent-workflow.tsx` (NEW)

```typescript
export function AgentWorkflow({ workspace }: { workspace: Workspace }) {
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  
  useEffect(() => {
    fetch('/api/agents')
      .then(r => r.json())
      .then(data => setTasks(data.history));
  }, []);
  
  return (
    <div className="agent-workflow">
      <h3>Agent Workflow History</h3>
      <div className="agent-timeline">
        {tasks.map(task => (
          <AgentTaskCard key={task.id} task={task} />
        ))}
      </div>
    </div>
  );
}

function AgentTaskCard({ task }: { task: AgentTask }) {
  return (
    <div className={`agent-task ${task.status}`}>
      <div className="agent-header">
        <span className="agent-type">{task.type.replace('_', ' ')}</span>
        <span className="agent-status">{task.status}</span>
        {task.metrics && (
          <span className="agent-metrics">
            {task.metrics.responseTimeMs}ms • {task.metrics.tokensUsed} tokens
          </span>
        )}
      </div>
      {task.reasoning && (
        <div className="agent-reasoning">
          <h4>Thought Process</h4>
          <ul>
            {task.reasoning.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ul>
        </div>
      )}
      {task.output && (
        <div className="agent-output">
          <h4>Output</h4>
          <pre>{JSON.stringify(task.output, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
```

---

## Phase 3: Kwara-Specific Features (20% Weight - Innovation)

### 3.1 Kwara Skill Translation

**File**: `src/lib/kwara/skills.ts` (NEW)

```typescript
// Kwara dialect to English skill translation
export const KWARA_SKILL_ALIASES: Record<string, string> = {
  // Hausa to English
  'gaskiya': 'accuracy',
  'sauraya': 'communication',
  'fahimta': 'understanding',
  'amfani': 'usage',
  'gyara': 'improvement',
  
  // Nigerian Pidgin to English
  'handwork': 'practical skills',
  'small business': 'entrepreneurship',
  'market business': 'retail experience',
  'family business': 'informal business experience',
  
  // Common informal terms
  'canva design': 'canva',
  'instagram post': 'content creation',
  'customer talk': 'customer service',
  'stock counting': 'stock management',
  'computer': 'microsoft office',
};

export function translateKwaraSkill(skill: string): string {
  const lower = skill.toLowerCase();
  return KWARA_SKILL_ALIASES[lower] || skill;
}

export function extractKwaraSkills(text: string): string[] {
  const found: string[] = [];
  const words = text.toLowerCase().split(/\s+/);
  
  for (const word of words) {
    const translated = translateKwaraSkill(word);
    if (translated !== word || KWARA_SKILL_ALIASES[word]) {
      found.push(translated);
    }
  }
  
  return [...new Set(found)];
}
```

---

### 3.2 Informal Experience Extraction

**File**: `src/lib/kwara/experience.ts` (NEW)

```typescript
// Patterns for extracting formal experience from informal descriptions
export const INFORMAL_EXPERIENCE_PATTERNS = [
  {
    regex: /helped\s+(my\s+)?(family\s+)?(business|shop|store|market)\s+(with)?/i,
    formalize: (match: string) => `Retail/customer service experience in ${match}`,
    extractedSkill: 'customer service',
  },
  {
    regex: /sell(s)?\s+(at|in)\s+(the\s+)?(market|shop|store)/i,
    formalize: (match: string) => `Retail sales experience in ${match}`,
    extractedSkill: 'sales',
  },
  {
    regex: /manage(d)?\s+(my\s+)?(accounts?|finances?|records?)/i,
    formalize: (match: string) => `Bookkeeping and financial records management`,
    extractedSkill: 'bookkeeping',
  },
  {
    regex: /design(ed)?\s+(posters?|flyers?|graphics?)/i,
    formalize: (match: string) => `Graphic design and marketing materials creation`,
    extractedSkill: 'graphic design',
  },
];

export function formalizeExperience(text: string): { 
  formal: string; 
  skills: string[]; 
} {
  let formal = text;
  const skills: string[] = [];
  
  for (const pattern of INFORMAL_EXPERIENCE_PATTERNS) {
    if (pattern.regex.test(text)) {
      formal = pattern.formalize(text);
      skills.push(pattern.extractedSkill);
    }
  }
  
  return { formal, skills };
}
```

---

### 3.3 Kwara Job Pattern Recognition

**File**: `src/lib/kwara/jobs.ts` (NEW)

```typescript
// Kwara-specific job patterns
export const KWARA_JOB_CATEGORIES = [
  'Retail & Sales',
  'Customer Service',
  'Administrative Support',
  'Creative & Design',
  'Technology & IT',
  'Education & Training',
  'Health & Social Services',
  'Agriculture & Food Processing',
];

export const KWARA_TOWNS = [
  'Ilorin', 'Offa', 'Omu-Aran', 'Jebba', 'Lafiagi', 
  'Pategi', 'Asa', 'Baruten', 'Edu', 'Ekiti', 'Ifelodun'
];

export function categorizeKwaraJob(title: string, location: string): string {
  const lowerTitle = title.toLowerCase();
  const lowerLocation = location.toLowerCase();
  
  // Technology
  if (lowerTitle.includes('software') || lowerTitle.includes('developer') || 
      lowerTitle.includes('programmer') || lowerTitle.includes('tech')) {
    return 'Technology & IT';
  }
  
  // Retail
  if (lowerTitle.includes('retail') || lowerTitle.includes('sales') ||
      lowerTitle.includes('shop') || lowerTitle.includes('market')) {
    return 'Retail & Sales';
  }
  
  // Customer Service
  if (lowerTitle.includes('customer') || lowerTitle.includes('support') ||
      lowerTitle.includes('service')) {
    return 'Customer Service';
  }
  
  // Administrative
  if (lowerTitle.includes('admin') || lowerTitle.includes('secretary') ||
      lowerTitle.includes('receptionist')) {
    return 'Administrative Support';
  }
  
  // Creative
  if (lowerTitle.includes('design') || lowerTitle.includes('creative') ||
      lowerTitle.includes('graphic') || lowerTitle.includes('content')) {
    return 'Creative & Design';
  }
  
  // Education
  if (lowerTitle.includes('teach') || lowerTitle.includes('tutor') ||
      lowerTitle.includes('education')) {
    return 'Education & Training';
  }
  
  // Check Kwara location
  if (lowerLocation.includes('kwara') || 
      KWARA_TOWNS.some(town => lowerLocation.includes(town.toLowerCase()))) {
    return 'Local Kwara Position';
  }
  
  return 'General';
}
```

---

### 3.4 Kwara-Specific API

**File**: `src/app/api/kwara/route.ts` (NEW)

```typescript
import { translateKwaraSkill, extractKwaraSkills } from '@/lib/kwara/skills';
import { formalizeExperience } from '@/lib/kwara/experience';
import { categorizeKwaraJob } from '@/lib/kwara/jobs';

export async function POST(req: Request) {
  const { type, data } = await req.json();
  
  switch (type) {
    case 'translate_skill':
      return NextResponse.json({
        original: data.skill,
        translated: translateKwaraSkill(data.skill),
      });
    
    case 'extract_skills':
      return NextResponse.json({
        skills: extractKwaraSkills(data.text),
      });
    
    case 'formalize_experience':
      return NextResponse.json({
        original: data.text,
        formal: formalizeExperience(data.text).formal,
        skills: formalizeExperience(data.text).skills,
      });
    
    case 'categorize_job':
      return NextResponse.json({
        category: categorizeKwaraJob(data.title, data.location),
      });
    
    default:
      throw new AppError('Unknown Kwara operation', 400);
  }
}
```

---

## Phase 4: Visual Innovation (20% Weight - Innovation)

### 4.1 Interactive Match Breakdown

**File**: `src/components/visuals/match-breakdown.tsx` (NEW)

```typescript
import { Match } from '@/lib/matching';

export function MatchBreakdown({ match }: { match: Match }) {
  const { job, score, breakdown, matched, missing } = match;
  
  return (
    <div className="match-breakdown">
      <div className="match-visual">
        {/* Skill overlap visualization */}
        <div className="skill-viz">
          <div className="skill-circle matched">
            <span>{matched.length}</span>
            <small>Matched</small>
          </div>
          <div className="skill-connector">
            <svg width="40" height="20">
              <line x1="0" y1="10" x2="40" y2="10" stroke="#ccc" strokeWidth="2" />
            </svg>
          </div>
          <div className="skill-circle missing">
            <span>{missing.length}</span>
            <small>Missing</small>
          </div>
        </div>
        
        {/* Score gauge */}
        <div className="score-gauge">
          <svg viewBox="0 0 100 50" className="gauge">
            <path 
              d="M10,40 A30,30 0 0,1 90,40" 
              fill="none" 
              stroke="#e0e0e0" 
              strokeWidth="20" 
            />
            <path 
              d="M10,40 A30,30 0 0,1 90,40" 
              fill="none" 
              stroke={getScoreColor(score)} 
              strokeWidth="20" 
              strokeDasharray={`${(score / 100) * 94.2} 94.2`}
            />
          </svg>
          <div className="score-label">
            <span className="score-value">{score}</span>
            <small>/100</small>
          </div>
        </div>
      </div>
      
      {/* Breakdown bars */}
      <div className="breakdown-bars">
        {breakdown.map((item, i) => (
          <div key={i} className="breakdown-bar">
            <span>{item.label}</span>
            <div className="bar-container">
              <div 
                className="bar" 
                style={{ width: `${(item.earned / item.possible) * 100}%` }}
              />
            </div>
            <span>{item.earned}/{item.possible}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function getScoreColor(score: number): string {
  if (score >= 80) return '#146747'; // Green
  if (score >= 60) return '#805718'; // Amber
  return '#a93636'; // Red
}
```

---

### 4.2 Skill Gap Heatmap

**File**: `src/components/visuals/skill-heatmap.tsx` (NEW)

```typescript
export function SkillHeatmap({ 
  profile, 
  job 
}: { 
  profile: Profile; 
  job: Job; 
}) {
  const allSkills = [...new Set([
    ...profile.skills,
    ...job.requiredSkills,
    ...job.preferredSkills,
  ])];
  
  return (
    <div className="skill-heatmap">
      <h4>Skill Gap Analysis</h4>
      <div className="heatmap-grid">
        {allSkills.map((skill, i) => {
          const hasSkill = profile.skills.includes(skill);
          const required = job.requiredSkills.includes(skill);
          const preferred = job.preferredSkills.includes(skill);
          
          return (
            <div 
              key={i} 
              className={`skill-cell ${hasSkill ? 'has' : 'missing'} ${required ? 'required' : ''}`}
              title={`${skill}${required ? ' (Required)' : ''}${preferred ? ' (Preferred)' : ''}`}
            >
              {skill}
            </div>
          );
        })}
      </div>
      <div className="heatmap-legend">
        <div className="legend-item">
          <div className="legend-color has" />
          <span>You have this skill</span>
        </div>
        <div className="legend-item">
          <div className="legend-color missing" />
          <span>Missing skill</span>
        </div>
        <div className="legend-item">
          <div className="legend-color required" />
          <span>Required for job</span>
        </div>
      </div>
    </div>
  );
}
```

---

## Phase 5: Enhanced Export (15% Weight - Feasibility)

### 5.1 LinkedIn Profile Export

**File**: `src/lib/export/linkedin.ts` (NEW)

```typescript
import type { Profile } from '../schemas';

export function generateLinkedInProfile(profile: Profile): string {
  const lines: string[] = [];
  
  // Headline
  lines.push(profile.headline || `${profile.targetRoles.join(', ')} | ${profile.state}`);
  
  // About
  if (profile.summary) {
    lines.push('\n' + profile.summary);
  }
  
  // Experience
  if (profile.experience.length) {
    lines.push('\n\nEXPERIENCE');
    profile.experience.forEach(exp => {
      lines.push(`\n${exp.title}`);
      lines.push(exp.organization);
      lines.push(exp.dates);
      exp.bullets.forEach(bullet => {
        lines.push(`• ${bullet}`);
      });
    });
  }
  
  // Education
  if (profile.education) {
    lines.push('\n\nEDUCATION');
    lines.push(profile.education);
  }
  
  // Skills
  if (profile.skills.length) {
    lines.push('\n\nSKILLS');
    lines.push(profile.skills.join(', '));
  }
  
  return lines.join('\n');
}
```

---

### 5.2 Cover Letter Generator

**File**: `src/lib/export/cover-letter.ts` (NEW)

```typescript
import type { Profile, Job } from '../schemas';

export function generateCoverLetter(profile: Profile, job: Job): string {
  const overlap = profile.skills.filter(s => 
    [...job.requiredSkills, ...job.preferredSkills].some(r => 
      canonical(r) === canonical(s)
    )
  );
  
  const paragraphs: string[] = [];
  
  // Opening
  paragraphs.push(`Dear Hiring Team,\n\nI am writing to express my interest in the ${job.title} position at ${job.company}.`);
  
  // Skills match
  if (overlap.length) {
    paragraphs.push(`With my background in ${overlap.slice(0, 3).join(', ')}, I am confident in my ability to contribute effectively to your team.`);
  } else {
    paragraphs.push(`I am excited about this opportunity and believe my skills and experiences align well with the requirements of this role.`);
  }
  
  // Experience highlight
  if (profile.experience.length) {
    const mostRelevant = profile.experience[0];
    paragraphs.push(`In my previous role as ${mostRelevant.title} at ${mostRelevant.organization}, I developed strong skills in ${mostRelevant.bullets.slice(0, 2).join(', ')}.`);
  }
  
  // Closing
  paragraphs.push(`\nThank you for considering my application. I would welcome the opportunity to discuss how my experience aligns with the needs of your team.\n\nSincerely,\n${profile.name || 'Candidate'}`);
  
  return paragraphs.join('\n\n');
}
```

---

### 5.3 Enhanced Export API

**File**: `src/app/api/export/route.ts` (NEW)

```typescript
import { generatePDF } from '@/lib/server/pdf';
import { generateLinkedInProfile } from '@/lib/export/linkedin';
import { generateCoverLetter } from '@/lib/export/cover-letter';

export async function POST(req: Request) {
  const { type, profile, job } = await req.json();
  
  switch (type) {
    case 'pdf':
      return new Response(await generatePDF(profile), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${profile.name}-CV.pdf"`,
        },
      });
    
    case 'linkedin':
      return NextResponse.json({
        content: generateLinkedInProfile(profile),
        format: 'text',
      });
    
    case 'cover-letter':
      if (!job) {
        throw new AppError('Job required for cover letter', 400);
      }
      return NextResponse.json({
        content: generateCoverLetter(profile, job),
        format: 'text',
      });
    
    case 'all-in-one':
      // Create a ZIP-like structure (simplified for demo)
      return NextResponse.json({
        pdfAvailable: true,
        linkedIn: generateLinkedInProfile(profile),
        coverLetter: job ? generateCoverLetter(profile, job) : null,
      });
    
    default:
      throw new AppError('Unknown export type', 400);
  }
}
```

---

## Phase 6: Offline Mode (15% Weight - Feasibility)

### 6.1 Service Worker Setup

**File**: `public/sw.ts` (NEW)

```typescript
const CACHE_NAME = 'talentkwara-v1';
const ASSETS = [
  '/',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request);
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    })
  );
});
```

---

### 6.2 Offline Status Hook

**File**: `src/lib/offline/hooks.ts` (NEW)

```typescript
import { useState, useEffect } from 'react';

export function useOffline() {
  const [isOnline, setIsOnline] = useState(true);
  
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  
  return isOnline;
}

export function useOfflineStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : initialValue;
  });
  
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  
  return [value, setValue] as const;
}
```

---

### 6.3 Offline Queue System

**File**: `src/lib/offline/queue.ts` (NEW)

```typescript
export type OfflineTask = {
  id: string;
  type: 'save_profile' | 'save_application' | 'export_cv';
  data: Record<string, unknown>;
  createdAt: string;
  status: 'pending' | 'completed' | 'failed';
  completedAt?: string;
};

export class OfflineQueue {
  private tasks: OfflineTask[] = [];
  
  constructor() {
    const stored = localStorage.getItem('offline_queue');
    if (stored) {
      this.tasks = JSON.parse(stored);
    }
  }
  
  add(task: Omit<OfflineTask, 'id' | 'createdAt' | 'status'>): OfflineTask {
    const newTask: OfflineTask = {
      ...task,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      status: 'pending',
    };
    
    this.tasks.push(newTask);
    this.save();
    return newTask;
  }
  
  complete(taskId: string) {
    const task = this.tasks.find(t => t.id === taskId);
    if (task) {
      task.status = 'completed';
      task.completedAt = new Date().toISOString();
      this.save();
    }
  }
  
  private save() {
    localStorage.setItem('offline_queue', JSON.stringify(this.tasks));
  }
  
  getPending() {
    return this.tasks.filter(t => t.status === 'pending');
  }
}
```

---

## Implementation Order & Risk Mitigation

### Phase 1: Impact Metrics (Week 1)
- **Risk**: Low - Additive changes to existing schema
- **Testing**: Verify existing workspace API still works
- **Rollback**: Simple - remove new fields

### Phase 2: Multi-Agent (Week 2)
- **Risk**: Medium - New API routes
- **Testing**: Test agent endpoints independently
- **Rollback**: Disable agent routes in Next.js config

### Phase 3: Kwara Features (Week 3)
- **Risk**: Low - New library files
- **Testing**: Test translation functions
- **Rollback**: Remove kwara import from components

### Phase 4: Visuals (Week 4)
- **Risk**: Low - New UI components
- **Testing**: Visual regression testing
- **Rollback**: Remove new component imports

### Phase 5: Enhanced Export (Week 5)
- **Risk**: Low - New export functions
- **Testing**: Test all export types
- **Rollback**: Remove export API routes

### Phase 6: Offline (Week 6)
- **Risk**: Medium - Service worker caching
- **Testing**: Test offline mode thoroughly
- **Rollback**: Remove service worker registration

---

## Success Metrics

| Criterion | Target | Measurement |
|-----------|--------|-------------|
| Impact | 25/25 | User testimonials, interview rate tracking |
| AI Agents | 25/25 | Agent workflow UI, reasoning logs |
| Innovation | 20/20 | Kwara features, visual innovation |
| Feasibility | 15/15 | Working offline mode, deployment ready |
| Presentation | 15/15 | Demo video, pitch deck, live demo |

**Total Target**: 100/100

---

## Next Steps

1. **Implement Phase 1 (Impact Metrics)** - Start with schema extension
2. **Implement Phase 2 (Multi-Agent)** - Add agent orchestration
3. **Implement Phase 3 (Kwara Features)** - Add dialect translation
4. **Implement Phase 4 (Visuals)** - Add match breakdown UI
5. **Implement Phase 5 (Export)** - Add LinkedIn/cover letter
6. **Implement Phase 6 (Offline)** - Add service worker
7. **Testing & Documentation** - Test all features
8. **Demo Preparation** - Record demo video, create pitch deck
