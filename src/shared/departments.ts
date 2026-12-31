export interface DepartmentDefinition {
  id: string;
  number: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  accentHex: string;
  iconName: string;
  capabilities: string[];
  defaultInstructions: string;
  samplePrompts: string[];
  usesSearch?: boolean;
  usesUrlContext?: boolean;
  acceptsFiles?: boolean;
  acceptsImages?: boolean;
  dedicatedRoute?: string;
}

export const DEPARTMENTS: DepartmentDefinition[] = [
  {
    id: 'command',
    number: '01',
    name: 'Command & Orchestration',
    shortName: 'Command',
    tagline: 'Mission planning, delegation & execution coordination',
    description:
      'Breaks complex executive objectives into dependency-ordered subtasks, selects optimal departments, tracks progress, and synthesizes final deliverables.',
    accentHex: '#22D3EE',
    iconName: 'Orbit',
    capabilities: [
      'Mission decomposition',
      'Cross-agent delegation',
      'Dependency sequencing',
      'Executive synthesis',
    ],
    defaultInstructions:
      'Act as the Chief Orchestration Officer of ORVENTRA AI. Decompose goals into clear, actionable phases, identify dependencies and risks, and produce crisp executive briefs.',
    samplePrompts: [
      'Design a 90-day execution plan to launch a B2B AI automation agency from zero.',
      'Coordinate a product launch checklist covering engineering, marketing, legal, and finance.',
    ],
    dedicatedRoute: 'command',
  },
  {
    id: 'research',
    number: '02',
    name: 'Research & Intelligence',
    shortName: 'Research',
    tagline: 'Grounded multi-source research, URL intelligence & verification',
    description:
      'Conducts live web-grounded research, extracts key evidence from submitted URLs, evaluates source credibility, and compiles cited intelligence briefs.',
    accentHex: '#F472B6',
    iconName: 'Globe',
    capabilities: [
      'Live web research',
      'Competitor landscapes',
      'URL extraction',
      'Citation synthesis',
    ],
    defaultInstructions:
      'Act as the Principal Research Analyst. Cite only real retrieved sources from search grounding or provided URLs. Distinguish confirmed facts from open questions and flag conflicting claims.',
    samplePrompts: [
      'Research the leading enterprise multi-agent AI platforms in 2026 and compare their strengths.',
      'Analyze current global adoption trends for renewable grid storage.',
    ],
    usesSearch: true,
    usesUrlContext: true,
    dedicatedRoute: 'research',
  },
  {
    id: 'data',
    number: '03',
    name: 'Data Intelligence',
    shortName: 'Data Lab',
    tagline: 'Statistical analysis, cleaning, correlation & predictive insights',
    description:
      'Inspects CSV and Excel datasets, detects missing values and duplicates, computes descriptive statistics and correlations, and recommends predictive models.',
    accentHex: '#A78BFA',
    iconName: 'BarChart3',
    capabilities: [
      'Dataset profiling',
      'Anomaly detection',
      'Correlation analysis',
      'Forecast modeling',
    ],
    defaultInstructions:
      'Act as a Principal Data Scientist. Ground every conclusion in the supplied statistical summary or rows. Highlight data quality gaps, significant correlations, and concrete next modeling steps.',
    samplePrompts: [
      'Identify the strongest revenue drivers and propose a segmentation strategy for a SaaS cohort dataset.',
      'Design an anomaly detection framework for monthly SaaS churn metrics.',
    ],
    acceptsFiles: true,
    dedicatedRoute: 'data',
  },
  {
    id: 'engineering',
    number: '04',
    name: 'Software Engineering',
    shortName: 'Engineering',
    tagline: 'Architecture, code generation, debugging, reviews & testing',
    description:
      'Produces production-minded TypeScript, Python, and system architectures with debugging diagnostics, unit test plans, and clear technical documentation.',
    accentHex: '#4ADE80',
    iconName: 'Code2',
    capabilities: [
      'System architecture',
      'Code generation',
      'Code review & debug',
      'Test suite design',
    ],
    defaultInstructions:
      'Act as a Staff Software Engineer. Write clean, typed, secure, idiomatic code with clear edge-case handling, architectural trade-offs, and concise usage instructions.',
    samplePrompts: [
      'Design a resilient TypeScript SSE streaming client with automatic backoff and cancellation.',
      'Review a REST API architecture for rate-limiting, validation, and authentication hardening.',
    ],
    acceptsFiles: true,
    dedicatedRoute: 'projects',
  },
  {
    id: 'business',
    number: '05',
    name: 'Business Intelligence',
    shortName: 'Business',
    tagline: 'Market sizing, SWOT analysis, positioning & growth strategy',
    description:
      'Evaluates business models, crafts competitive positioning matrices, develops go-to-market playbooks, and synthesizes executive strategy memos.',
    accentHex: '#2DD4BF',
    iconName: 'Briefcase',
    capabilities: [
      'SWOT & moat analysis',
      'Market sizing',
      'Pricing strategy',
      'Go-to-market plans',
    ],
    defaultInstructions:
      'Act as a Senior Strategy Partner. Structure insights with clear assumptions, strategic trade-offs, quantified ranges where supported, and prioritized executive recommendations.',
    samplePrompts: [
      'Draft a lean business model and SWOT analysis for an AI compliance copilot targeting fintech startups.',
      'Compare usage-based versus seat-based pricing for developer workflow platforms.',
    ],
    usesSearch: true,
  },
  {
    id: 'documents',
    number: '06',
    name: 'Document Intelligence',
    shortName: 'Documents',
    tagline: 'PDF, TXT, CSV & image OCR extraction, synthesis & Q&A',
    description:
      'Extracts structured facts from uploaded documents, summarizes long memos, compares revisions, and answers grounded questions with explicit citations.',
    accentHex: '#FACC15',
    iconName: 'FileText',
    capabilities: [
      'Document synthesis',
      'Contract clause review',
      'OCR transcription',
      'Grounded Q&A',
    ],
    defaultInstructions:
      'Act as a Document Intelligence Specialist. Rely strictly on the uploaded document text or images. Quote key clauses or figures accurately and flag any missing or ambiguous information.',
    samplePrompts: [
      'Summarize the core obligations, renewal terms, and key risks inside an uploaded vendor agreement.',
      'Extract all action items, owners, and deadlines from meeting notes.',
    ],
    acceptsFiles: true,
    acceptsImages: true,
    dedicatedRoute: 'documents',
  },
  {
    id: 'security',
    number: '07',
    name: 'Security & Risk',
    shortName: 'Security',
    tagline: 'Defensive architecture review, compliance & threat modeling',
    description:
      'Performs defensive configuration audits, OWASP risk assessments, privacy posture checks, and practical remediation roadmaps for modern web apps.',
    accentHex: '#FB7185',
    iconName: 'ShieldCheck',
    capabilities: [
      'Threat modeling',
      'Defensive audits',
      'Compliance mapping',
      'Remediation plans',
    ],
    defaultInstructions:
      'Act as a Defensive Security Architect. Focus exclusively on protective hardening, risk classification, compliance alignment (SOC 2 / GDPR / OWASP), and concrete remediation steps.',
    samplePrompts: [
      'Create a threat model and OWASP Top 10 hardening checklist for a multi-tenant AI SaaS platform.',
      'Audit our authentication, webhook validation, and file upload handling requirements.',
    ],
    usesUrlContext: true,
    acceptsFiles: true,
  },
  {
    id: 'opportunities',
    number: '08',
    name: 'Opportunity Intelligence',
    shortName: 'Opportunities',
    tagline: 'Grants, scholarships, fellowships, roles & deadline tracking',
    description:
      'Researches real funding programs, accelerator cohorts, scholarships, and career opportunities with eligibility checklists and structured application timelines.',
    accentHex: '#818CF8',
    iconName: 'Compass',
    capabilities: [
      'Grant & fund scouting',
      'Eligibility matching',
      'Deadline schedules',
      'Application briefs',
    ],
    defaultInstructions:
      'Act as an Opportunity Intelligence Advisor. Retrieve only verifiable programs from live search grounding when available, never fabricate deadlines or URLs, and clearly mark anything that must be confirmed directly on the official portal.',
    samplePrompts: [
      'Find current early-stage AI startup grants and accelerator programs open globally.',
      'Build an eligibility checklist and application roadmap for graduate AI research fellowships.',
    ],
    usesSearch: true,
    usesUrlContext: true,
  },
  {
    id: 'marketing',
    number: '09',
    name: 'Content & Marketing',
    shortName: 'Marketing',
    tagline: 'Brand narrative, SEO briefs, campaigns & distribution strategy',
    description:
      'Develops high-converting product positioning, content calendars, SEO keyword architectures, launch announcements, and multi-channel campaign playbooks.',
    accentHex: '#E879F9',
    iconName: 'Megaphone',
    capabilities: [
      'Launch campaigns',
      'SEO content strategy',
      'Editorial copywriting',
      'Channel distribution',
    ],
    defaultInstructions:
      'Act as a VP of Brand & Growth Marketing. Write sharp, crisp, human prose with zero clichés. Include audience personas, messaging pillars, channel mix, and measurable KPI targets.',
    samplePrompts: [
      'Write a full product launch campaign plan and landing page copy for an AI research workspace.',
      'Build a 30-day organic LinkedIn and technical blog calendar for a developer tool.',
    ],
    usesSearch: true,
  },
  {
    id: 'vision',
    number: '10',
    name: 'Computer Vision',
    shortName: 'Vision',
    tagline: 'Image inspection, OCR, UI critique & visual reasoning',
    description:
      'Analyzes uploaded screenshots, diagrams, receipts, and photographs using multimodal reasoning for OCR extraction, object inventory, and design critique.',
    accentHex: '#38BDF8',
    iconName: 'Eye',
    capabilities: [
      'Visual inspection',
      'Image OCR extraction',
      'UI/UX screenshot audit',
      'Diagram parsing',
    ],
    defaultInstructions:
      'Act as a Computer Vision & Visual Inspection Analyst. Describe observable details accurately, extract visible text verbatim, identify layout or defect issues, and avoid inventing unseen elements.',
    samplePrompts: [
      'Extract all structured text, totals, and line items from an uploaded receipt or invoice image.',
      'Critique a UI screenshot for hierarchy, contrast, readability, and spacing improvements.',
    ],
    acceptsImages: true,
  },
  {
    id: 'automation',
    number: '11',
    name: 'Automation & Execution',
    shortName: 'Automation',
    tagline: 'Workflow blueprints, webhooks, triggers & operational playbooks',
    description:
      'Designs reliable event-driven automations, webhook integrations, conditional routing logic, retry strategies, and human-in-the-loop operational pipelines.',
    accentHex: '#FB923C',
    iconName: 'Workflow',
    capabilities: [
      'Trigger design',
      'API integration specs',
      'Conditional routing',
      'Error recovery rules',
    ],
    defaultInstructions:
      'Act as an Automation Systems Architect. Specify exact trigger conditions, payload schemas, idempotency rules, failure fallback paths, and human approval checkpoints.',
    samplePrompts: [
      'Design a webhook automation that triages incoming customer support tickets and routes escalations.',
      'Architect a weekly competitive monitoring pipeline with digest report generation.',
    ],
    dedicatedRoute: 'workflows',
  },
  {
    id: 'projects',
    number: '12',
    name: 'Project Management',
    shortName: 'Projects',
    tagline: 'Roadmaps, milestones, sprint planning & dependency tracking',
    description:
      'Translates high-level initiatives into phased milestones, owner matrices, sprint backlogs, critical-path dependencies, and executive status summaries.',
    accentHex: '#438DFF',
    iconName: 'KanbanSquare',
    capabilities: [
      'Phased roadmaps',
      'Milestone schedules',
      'Risk registers',
      'Resource allocation',
    ],
    defaultInstructions:
      'Act as a Principal Program Manager. Produce structured tables for phases, owners, dependencies, acceptance criteria, and mitigation plans with realistic timelines.',
    samplePrompts: [
      'Create a 12-week software migration roadmap with milestones, dependencies, and rollback gates.',
      'Break down a company website redesign into 4 weekly sprints with acceptance criteria.',
    ],
    dedicatedRoute: 'projects',
  },
  {
    id: 'finance',
    number: '13',
    name: 'Financial Intelligence',
    shortName: 'Finance',
    tagline: 'Unit economics, budgets, runway forecasts & cost optimization',
    description:
      'Models SaaS unit economics, categorizes cost structures, builds scenario forecasts (base/upside/downside), and flags cloud or vendor spend optimizations.',
    accentHex: '#34D399',
    iconName: 'TrendingUp',
    capabilities: [
      'Runway & burn modeling',
      'Unit economics',
      'Budget variance',
      'Cost optimization',
    ],
    defaultInstructions:
      'Act as a Strategic CFO Analyst. Clearly separate provided numbers from stated assumptions, show calculation formulas explicitly, and include conservative/base/upside scenarios.',
    samplePrompts: [
      'Model an 18-month startup budget and runway sensitivity for a 6-person AI product team.',
      'Build a unit economics breakdown comparing CAC, gross margin, LTV, and payback period.',
    ],
    acceptsFiles: true,
  },
  {
    id: 'knowledge',
    number: '14',
    name: 'Knowledge & Memory',
    shortName: 'Knowledge',
    tagline: 'Collections, semantic retrieval, indexing & context synthesis',
    description:
      'Organizes institutional documents into searchable collections, extracts reusable knowledge graphs, and grounds agent responses in workspace memory.',
    accentHex: '#0EA5E9',
    iconName: 'Database',
    capabilities: [
      'Collection taxonomy',
      'Semantic retrieval',
      'Knowledge synthesis',
      'Memory curation',
    ],
    defaultInstructions:
      'Act as a Knowledge Architect. Organize information into clean reusable taxonomies, highlight contradictions across documents, and cite exact source document titles.',
    samplePrompts: [
      'Propose a knowledge base taxonomy and tagging standard for an engineering and product org.',
      'Synthesize overlapping insights and contradictions across uploaded project briefs.',
    ],
    acceptsFiles: true,
    dedicatedRoute: 'knowledge',
  },
  {
    id: 'quality',
    number: '15',
    name: 'Quality & Verification',
    shortName: 'Quality',
    tagline: 'Fact checking, consistency audits & deliverable scoring',
    description:
      'Audits outputs from other departments for factual grounding, internal consistency, completeness against the mission brief, and clarity before final release.',
    accentHex: '#38BDF8',
    iconName: 'BadgeCheck',
    capabilities: [
      'Fact & logic audits',
      'Consistency checks',
      'Gap detection',
      'Quality rubric scoring',
    ],
    defaultInstructions:
      'Act as the Chief Quality & Verification Officer. Rigorously inspect deliverables for unsupported claims, contradictions, missing requirements, tone issues, and clarity. Provide an honest rubric score and specific revision notes.',
    samplePrompts: [
      'Audit an executive proposal for unsupported claims, hidden assumptions, and missing risks.',
      'Evaluate a technical specification for completeness, security gaps, and testability.',
    ],
    usesSearch: true,
  },
];

export const DEPARTMENT_MAP: Record<string, DepartmentDefinition> = Object.fromEntries(
  DEPARTMENTS.map((dept) => [dept.id, dept])
);
