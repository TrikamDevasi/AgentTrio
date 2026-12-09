import { Type } from '@google/genai';
import type { BudgetItem, ChecklistItem, ScheduleItem } from '../../../src/types/event';

export interface WorkhorseOutput {
  schedule: ScheduleItem[];
  budget: BudgetItem[];
  checklist: ChecklistItem[];
  fixesApplied: string[];
}

export const workhorseResponseSchema = {
  type: Type.OBJECT,
  properties: {
    schedule: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          startTime: { type: Type.STRING, description: '24-hour HH:MM format, e.g. 09:00' },
          endTime: { type: Type.STRING, description: '24-hour HH:MM format, e.g. 10:15' },
          durationMinutes: {
            type: Type.INTEGER,
            description: 'Exact block duration in minutes (must equal endTime minus startTime)',
          },
          title: { type: Type.STRING },
          phase: {
            type: Type.STRING,
            enum: ['Setup', 'Arrival', 'Main Program', 'Food & Break', 'Wrap-Up'],
          },
          location: { type: Type.STRING },
          owner: { type: Type.STRING },
          notes: { type: Type.STRING },
        },
        required: [
          'id',
          'startTime',
          'endTime',
          'durationMinutes',
          'title',
          'phase',
          'location',
          'owner',
          'notes',
        ],
      },
    },
    budget: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: { type: Type.STRING },
          allocated: { type: Type.NUMBER },
          percentage: {
            type: Type.NUMBER,
            description: 'Percentage of total event budget (0-100)',
          },
          vendorOrScope: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: ['Essential', 'High', 'Flexible'],
          },
          notes: { type: Type.STRING },
        },
        required: ['id', 'category', 'allocated', 'percentage', 'vendorOrScope', 'priority', 'notes'],
      },
    },
    checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          task: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: [
              'Venue',
              'Catering',
              'AV & Tech',
              'Marketing & Guests',
              'Operations',
              'Safety & Contingency',
            ],
          },
          priority: {
            type: Type.STRING,
            enum: ['Critical', 'High', 'Medium'],
          },
          dueWindow: { type: Type.STRING },
          owner: { type: Type.STRING },
        },
        required: ['id', 'task', 'category', 'priority', 'dueWindow', 'owner'],
      },
    },
    fixesApplied: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ['schedule', 'budget', 'checklist', 'fixesApplied'],
};
