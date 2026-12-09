# Agent Trio — AI Event Planner

> Three intelligent agents. One event plan you can trust.

Agent Trio is a full-stack multi-agent AI event planning web application built with React, Vite, TypeScript, Tailwind CSS, Express, and Google Gemini.

## Problem Statement

Organising an event—such as a college fest, workshop, birthday party, or conference—requires deciding a clash-free schedule, splitting a constrained budget, and tracking operational tasks without overspending or missing essentials. Relying on a single AI draft risks undetected math errors, overlapping blocks, or missing safety tasks.

### User Inputs
1. Event Type
2. Event Date & Time Window
3. Total Budget & Currency
4. Number of Guests

### Outputs
1. Chronological Event Schedule
2. Budget Breakdown with Contingency Reserve
3. Actionable Pre-Event & Day-Of Checklist
4. Adversarial Risk & Audit Report

## Setup

```bash
git clone https://github.com/TrikamDevasi/AgentTrio.git
cd AgentTrio
npm install
```

Copy `.env.example` to `.env`, configure `GEMINI_API_KEY`, and run `npm run dev`.
