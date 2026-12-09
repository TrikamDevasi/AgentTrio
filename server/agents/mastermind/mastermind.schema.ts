import { Type } from '@google/genai';

export const mastermindResponseSchema = {
  type: Type.OBJECT,
  properties: {
    strategySummary: { type: Type.STRING },
    keyConstraints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    budgetGuideline: { type: Type.STRING },
    timingGuideline: { type: Type.STRING },
    tasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          workstream: {
            type: Type.STRING,
            enum: ['schedule', 'budget', 'checklist', 'logistics'],
          },
          assignedTo: {
            type: Type.STRING,
            enum: ['Workhorse'],
          },
          priority: {
            type: Type.STRING,
            enum: ['HIGH', 'MEDIUM', 'LOW'],
          },
          objective: { type: Type.STRING },
          targetConstraint: { type: Type.STRING },
          dependsOn: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'id',
          'title',
          'workstream',
          'assignedTo',
          'priority',
          'objective',
          'targetConstraint',
        ],
      },
    },
  },
  required: ['strategySummary', 'keyConstraints', 'budgetGuideline', 'timingGuideline', 'tasks'],
};
