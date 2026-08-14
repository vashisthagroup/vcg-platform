// Register every agent once — imported at app startup so `runAgent()`
// and `listAgents()` can find them from anywhere.

import { registerAgent } from './core';
import { ScreeningAgent } from './screening';
import { MatchingAgent } from './matching';
import { SourcingAgent } from './sourcing';
import { SchedulingAgent } from './scheduling';
import { OutreachAgent } from './outreach';
import { ApprovalAgent } from './approval';

let registered = false;

export function registerAllAgents() {
  if (registered) return;
  registerAgent(new ScreeningAgent());
  registerAgent(new MatchingAgent());
  registerAgent(new SourcingAgent());
  registerAgent(new SchedulingAgent());
  registerAgent(new OutreachAgent());
  registerAgent(new ApprovalAgent());
  registered = true;
}

export * from './core';
export * from './llm';
export { ScreeningAgent } from './screening';
export { MatchingAgent } from './matching';
export { SourcingAgent } from './sourcing';
export { SchedulingAgent } from './scheduling';
export { OutreachAgent } from './outreach';
export { ApprovalAgent } from './approval';
