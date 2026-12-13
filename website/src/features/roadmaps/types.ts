export type Condition = {
  field:
    | 'citizenship'
    | 'residence'
    | 'degree'
    | 'funding'
    | 'visaType'
    | 'university';
  values: string[];
};
export type Answers = Partial<Record<Condition['field'], string>>;
export type Source = {
  id: string;
  title: string;
  url: string;
  verifiedOn: string | null;
};
export type Attachment = {
  mediaId: string;
  alt: string;
  caption: string;
  annotations: {
    label: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
};
export type Step = {
  id: string;
  title: string;
  instructions: string;
  field: string;
  example: string;
  officialUrl: string | null;
  required: boolean;
  conditions: Condition[];
  dependsOn: string[];
  sourceIds: string[];
  media: Attachment[];
  fee: { amountMinor: number; currency: string; note: string } | null;
  deadline: string | null;
  reviewed: boolean;
};
export type Stage = {
  id: string;
  title: string;
  description: string;
  conditions: Condition[];
  steps: Step[];
};
export type RoadmapDocument = {
  title: string;
  summary: string;
  locale: 'en' | 'am';
  country: string | null;
  university: string;
  cycleIds: string[];
  sources: Source[];
  stages: Stage[];
};
export type Roadmap = {
  id: string;
  title: string;
  locale: 'en' | 'am';
  country: string | null;
  state: string;
  draft: RoadmapDocument;
  version: number;
  revision: number;
  publishedRevisionId: string | null;
};
export type Progress = {
  stepId: string;
  title: string;
  status: 'pending' | 'complete' | 'skipped';
  note: string;
};
export type JourneyStep = Partial<Omit<Step, 'id' | 'title'>> & {
  id: string;
  title: string;
  applicability: 'required' | 'not_applicable' | 'needs_details';
  progress: Progress;
};
export type Journey = {
  resumeStepId: string | null;
  needsDetails: boolean;
  applicationId: string;
  roadmapId: string;
  revisionId: string;
  latestRevisionId: string | null;
  latestRevision: number;
  archived: boolean;
  version: number;
  answers: Answers;
  active: boolean;
  sourceWarnings: string[];
  document: Partial<Omit<RoadmapDocument, 'stages'>> & {
    title: string;
    locale: 'en' | 'am';
    summary: string;
    stages: (Partial<Omit<Stage, 'id' | 'title' | 'steps'>> & {
      id: string;
      title: string;
      steps: JourneyStep[];
    })[];
  };
  retiredProgress: Progress[];
};
export type Preview = {
  id: string;
  title: string;
  locale: 'en' | 'am';
  country: string | null;
  revision: number;
  summary: string;
  stages: { id: string; title: string }[];
};
export type Media = {
  sourceKind:'upload'|'youtube';url:string|null;
  id: string;
  title: string;
  mime: string;
  size: number;
  status: string;
  transcript: string;
  error: string | null;
};
export type SourceCheck = {
  sourceId: string;
  url: string;
  digest: string | null;
  checkedAt: string | null;
  changed: boolean;
  error: string | null;
};
export type RevisionUpdate = {
  document: RoadmapDocument;
  changes: {
    changed: string[];
    added: string[];
    removed: { id: string; title: string }[];
  };
};
