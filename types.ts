
export enum AgentType {
  SWITCH = 'switch',
  ROUTER = 'router',
  ACCESS_POINT = 'access_point',
  COORDINATOR = 'coordinator'
}

export enum AgentStatus {
  IDLE = 'idle',
  SENSING = 'sensing',
  PROCESSING = 'processing',
  ACTING = 'acting',
  COMMUNICATING = 'communicating',
  ERROR = 'error',
  RECOVERING = 'recovering'
}

export interface Metrics {
  cpuTemperature: number;
  asicTemperature?: number;
  voltage: number;
  current: number;
  poeUsage: number;
  bitErrorRate: number;
  fanSpeed: number;
  portsUp: number;
  portsDown: number;
}

export interface HealthPoint {
  time: string;
  score: number;
}

export interface Agent {
  id: string;
  type: AgentType;
  status: AgentStatus;
  metrics: Metrics;
  lastSeen: number;
  faultsDetected: number;
  actionsTaken: number;
  healthHistory?: HealthPoint[];
  location: string;
}

export interface Anomaly {
  id: string;
  timestamp: number;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  affectedAgents: string[];
}

export interface Coalition {
  id: string;
  name: string;
  type: 'thermal' | 'power' | 'security';
  members: string[];
  status: 'active' | 'standby';
  objective: string;
}

export interface SystemState {
  globalTemperature: number;
  totalPowerUsage: number;
  activeAgents: number;
  totalFaults: number;
  systemUptime: number;
}
