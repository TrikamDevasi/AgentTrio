import { Type } from '@google/genai';

export interface DevilsAdvocateOutput {
  needsRevision: boolean;
  critiqueSummary: string;
  resolvedFindingIds?: string[];
  findings: {
    id: string;
    severity: 'Critical' | 'Warning' | 'Advisory';
    area: 'Budget' | 'Schedule' | 'Checklist' | 'Logistics' | 'Guest Experience';
    title: string;
    detail: string;
    recommendedFix: string;
  }[];
  residualRisks: {
    id: string;
    severity: 'High' | 'Medium' | 'Low';
    risk: string;
    mitigation: string;
    owner: string;
  }[];
}

export const devilsAdvocateResponseSchema = {
  type: Type.OBJECT,
  properties: {
    needsRevision: { type: Type.BOOLEAN },
    critiqueSummary: { type: Type.STRING },
    resolvedFindingIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'In Round 2+, list ONLY prior Round 1 finding IDs that are objectively verified as fixed in the revised plan.',
    },
    findings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          severity: {
            type: Type.STRING,
            enum: ['Critical', 'Warning', 'Advisory'],
          },
          area: {
            type: Type.STRING,
            enum: ['Budget', 'Schedule', 'Checklist', 'Logistics', 'Guest Experience'],
          },
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          recommendedFix: { type: Type.STRING },
        },
        required: ['id', 'severity', 'area', 'title', 'detail', 'recommendedFix'],
      },
    },
    residualRisks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          severity: {
            type: Type.STRING,
            enum: ['High', 'Medium', 'Low'],
          },
          risk: { type: Type.STRING },
          mitigation: { type: Type.STRING },
          owner: { type: Type.STRING },
        },
        required: ['id', 'severity', 'risk', 'mitigation', 'owner'],
      },
    },
  },
  required: ['needsRevision', 'critiqueSummary', 'findings', 'residualRisks'],
};
