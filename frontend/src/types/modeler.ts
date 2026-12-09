import type { FormSchema } from './form';

export interface LintProblem {
  elementId: string;
  elementName: string;
  severity: 'ERROR' | 'WARNING';
  ruleId: string;
  message: string;
}

export interface ModelSummary {
  id: string;
  fileName: string;
  bpmnProcessId: string;
  name: string;
  targetEngine: string;
  executable: boolean;
  currentVersionNumber: number;
  versionTag?: string;
  lockVersion: number;
  errorCount: number;
  warningCount: number;
  updatedAt: string;
}

export interface ModelDetail extends ModelSummary {
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  bpmnXml: string;
  diagramJson: Record<string, unknown>;
  variablesSchema: Array<{
    name: string;
    direction: string;
    expression: string;
    scopeElementId: string;
    scopeElementName: string;
  }>;
  documentation?: string;
  problems: LintProblem[];
}

export interface TabDocument {
  localId: string;
  remoteId?: string;
  fileName: string;
  targetEngine: string;
  lockVersion: number;
  xml: string;
  dirty: boolean;
  problems: LintProblem[];
  diagramJson?: Record<string, unknown>;
  docType?: 'bpmn' | 'form';
  formSchema?: FormSchema;
}
