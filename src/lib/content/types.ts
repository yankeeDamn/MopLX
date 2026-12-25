export type Mark = { type: string; attrs?: Record<string, unknown> };
export type Node = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: Node[];
  marks?: Mark[];
  text?: string;
};
export type Doc = { type: "doc"; content?: Node[] };

export type WorkflowStep = { id: string; label: string; detail?: string; next: string[] };
export type Workflow = { title: string; animation: "reveal" | "flow"; steps: WorkflowStep[] };

export const EMPTY_DOC: Doc = { type: "doc", content: [] };
