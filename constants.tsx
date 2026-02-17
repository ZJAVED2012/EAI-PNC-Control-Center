
import React from 'react';
import { 
  Cpu, 
  Network, 
  Wifi, 
  Activity, 
  AlertTriangle, 
  Zap, 
  ShieldCheck, 
  Terminal,
  Server,
  Radio
} from 'lucide-react';
import { AgentType, AgentStatus } from './types';

export const ICONS = {
  [AgentType.SWITCH]: <Network className="w-5 h-5" />,
  [AgentType.ROUTER]: <Server className="w-5 h-5" />,
  [AgentType.ACCESS_POINT]: <Wifi className="w-5 h-5" />,
  [AgentType.COORDINATOR]: <ShieldCheck className="w-5 h-5" />,
  DASHBOARD: <Activity className="w-5 h-5" />,
  ANOMALIES: <AlertTriangle className="w-5 h-5" />,
  POWER: <Zap className="w-5 h-5" />,
  LOGS: <Terminal className="w-5 h-5" />,
  HARDWARE: <Cpu className="w-5 h-5" />,
  RADIO: <Radio className="w-5 h-5" />
};

export const STATUS_COLORS = {
  [AgentStatus.IDLE]: 'text-slate-400 bg-slate-400/10',
  [AgentStatus.SENSING]: 'text-cyan-400 bg-cyan-400/10',
  [AgentStatus.PROCESSING]: 'text-blue-400 bg-blue-400/10',
  [AgentStatus.ACTING]: 'text-purple-400 bg-purple-400/10',
  [AgentStatus.COMMUNICATING]: 'text-indigo-400 bg-indigo-400/10',
  [AgentStatus.ERROR]: 'text-red-400 bg-red-400/10',
  [AgentStatus.RECOVERING]: 'text-orange-400 bg-orange-400/10',
};

export const SEVERITY_COLORS = {
  low: 'text-blue-400 border-blue-400/20 bg-blue-400/5',
  medium: 'text-yellow-400 border-yellow-400/20 bg-yellow-400/5',
  high: 'text-orange-400 border-orange-400/20 bg-orange-400/5',
  critical: 'text-red-400 border-red-400/20 bg-red-400/5',
};
