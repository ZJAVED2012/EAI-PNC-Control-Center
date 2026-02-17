
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { 
  Activity, 
  ShieldAlert, 
  Terminal, 
  Settings, 
  Power, 
  RefreshCcw, 
  AlertOctagon,
  BrainCircuit,
  Network,
  AlertTriangle, 
  ShieldCheck,
  Search,
  Cpu,
  Zap,
  Radio,
  Timer,
  HeartPulse,
  Database,
  MessageSquare,
  Globe,
  MapPin,
  Lightbulb,
  Send,
  Loader2,
  Paperclip,
  RotateCcw,
  Stethoscope,
  DownloadCloud,
  ChevronUp,
  ChevronDown,
  X,
  Target,
  Layers,
  Map as MapIcon,
  Eye,
  Camera,
  LineChart as ChartIcon,
  TrendingUp,
  Monitor,
  Share2,
  Link2,
  Sliders,
  Play,
  Binary,
  Shield,
  Clock,
  Waves,
  Wifi,
  BarChart2,
  Thermometer,
  ZapOff
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from 'recharts';

import { Agent, AgentType, AgentStatus, Anomaly, SystemState, Coalition } from './types';
import { ICONS, STATUS_COLORS, SEVERITY_COLORS } from './constants';
import { getNetworkInsights, queryNeuralAssistant, ChatParams, analyzeAnomalyRootCause } from './services/geminiService';

// --- Types ---
interface Message {
  role: 'user' | 'assistant';
  content: string;
  image?: string;
  sources?: any[];
  model?: string;
  timestamp: number;
}

interface AnomalyGroup {
  id: string;
  anomalies: Anomaly[];
  startTime: number;
  affectedAgents: string[];
  severity: Anomaly['severity'];
  rootCause: string | null;
  confidence: number;
  isAnalyzing: boolean;
}

// --- Components ---
const SidebarItem: React.FC<{ 
  icon: React.ReactNode; 
  label: string; 
  active?: boolean; 
  onClick: () => void;
  badge?: number;
}> = ({ icon, label, active, onClick, badge }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl transition-all duration-300 ${
      active ? 'bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.4)]' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
    }`}
  >
    <div className="flex items-center gap-3">
      {icon}
      <span className="font-semibold text-sm tracking-wide">{label}</span>
    </div>
    {badge !== undefined && badge > 0 && (
      <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse">
        {badge}
      </span>
    )}
  </button>
);

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'agents' | 'anomalies' | 'logs' | 'map'>('dashboard');
  const [agents, setAgents] = useState<Agent[]>([]);
  const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
  const [systemState, setSystemState] = useState<SystemState>({
    globalTemperature: 45.2,
    totalPowerUsage: 2450,
    activeAgents: 0,
    totalFaults: 0,
    systemUptime: 99.98
  });
  const [logs, setLogs] = useState<{msg: string, type: string, time: number}[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [aiInsight, setAiInsight] = useState<string>("Initializing Neural Mesh...");
  const [isLoadingInsight, setIsLoadingInsight] = useState(false);
  const [chartData, setChartData] = useState<{time: string, temp: number, power: number}[]>([]);
  const [currentPolicy, setCurrentPolicy] = useState('PERFORMANCE');
  const [coalitions, setCoalitions] = useState<Coalition[]>([]);
  
  // States for asynchronous RCA results
  const [analysisResults, setAnalysisResults] = useState<Record<string, { rootCause: string; confidence: number }>>({});
  const [analyzingGroups, setAnalyzingGroups] = useState<Set<string>>(new Set());

  // Real-time tracking of updated IDs to show visual pings
  const [recentUpdates, setRecentUpdates] = useState<Set<string>>(new Set());

  // Chatbot & Inspection State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ data: string; mimeType: string } | null>(null);
  const [chatMode, setChatMode] = useState({ search: false, maps: false, thinking: false });
  const chatEndRef = useRef<HTMLDivElement>(null);

  const addLog = useCallback((msg: string, type: string = "info") => {
    setLogs(prev => [{ msg, type, time: Date.now() }, ...prev].slice(0, 100));
  }, []);

  // Optimized Correlation Logic with AI Integration
  const anomalyGroups = useMemo(() => {
    if (anomalies.length === 0) return [];
    const groups: AnomalyGroup[] = [];
    const sortedAnomalies = [...anomalies].sort((a, b) => b.timestamp - a.timestamp);

    sortedAnomalies.forEach(anomaly => {
      const timeWindow = 5 * 60 * 1000;
      let matchedGroup = groups.find(g => {
        const timeDiff = Math.abs(g.startTime - anomaly.timestamp);
        const hasSharedAgent = anomaly.affectedAgents.some(aId => g.affectedAgents.includes(aId));
        return timeDiff < timeWindow && hasSharedAgent;
      });

      if (matchedGroup) {
        matchedGroup.anomalies.push(anomaly);
        matchedGroup.affectedAgents = Array.from(new Set([...matchedGroup.affectedAgents, ...anomaly.affectedAgents]));
        if (anomaly.severity === 'critical' || (anomaly.severity === 'high' && matchedGroup.severity !== 'critical')) {
          matchedGroup.severity = anomaly.severity;
        }
      } else {
        const groupId = `INC-${anomaly.id.split('-')[1] || Date.now().toString(36)}`;
        groups.push({
          id: groupId,
          anomalies: [anomaly],
          startTime: anomaly.timestamp,
          affectedAgents: [...anomaly.affectedAgents],
          severity: anomaly.severity,
          rootCause: analysisResults[groupId]?.rootCause || null,
          confidence: analysisResults[groupId]?.confidence || 0,
          isAnalyzing: analyzingGroups.has(groupId)
        });
      }
    });
    return groups;
  }, [anomalies, analysisResults, analyzingGroups]);

  useEffect(() => {
    const initialAgents: Agent[] = [
      { id: 'SW-IUB-ADMIN-01', location: 'Admin Block South (29.3718, 71.7064)', type: AgentType.SWITCH, status: AgentStatus.IDLE, metrics: { cpuTemperature: 42, voltage: 52, current: 1.2, poeUsage: 450, bitErrorRate: 0.0001, fanSpeed: 40, portsUp: 44, portsDown: 4 }, lastSeen: Date.now(), faultsDetected: 1, actionsTaken: 12, healthHistory: [] },
      { id: 'RT-IUB-CORE-02', location: 'Main IT DC (29.3725, 71.7070)', type: AgentType.ROUTER, status: AgentStatus.SENSING, metrics: { cpuTemperature: 58, voltage: 48, current: 4.5, poeUsage: 0, bitErrorRate: 0.00001, fanSpeed: 60, portsUp: 8, portsDown: 0 }, lastSeen: Date.now(), faultsDetected: 0, actionsTaken: 5, healthHistory: [] },
      { id: 'AP-IUB-CS-09', location: 'CS Dept Floor 2 (29.3730, 71.7055)', type: AgentType.ACCESS_POINT, status: AgentStatus.COMMUNICATING, metrics: { cpuTemperature: 38, voltage: 54, current: 0.8, poeUsage: 25, bitErrorRate: 0.0012, fanSpeed: 0, portsUp: 1, portsDown: 0 }, lastSeen: Date.now(), faultsDetected: 3, actionsTaken: 8, healthHistory: [] },
      { id: 'SW-IUB-LIB-14', location: 'Library Main Hall (29.3710, 71.7080)', type: AgentType.SWITCH, status: AgentStatus.PROCESSING, metrics: { cpuTemperature: 45, voltage: 52, current: 1.5, poeUsage: 510, bitErrorRate: 0.0002, fanSpeed: 45, portsUp: 46, portsDown: 2 }, lastSeen: Date.now(), faultsDetected: 2, actionsTaken: 25, healthHistory: [] },
    ];
    setAgents(initialAgents);

    const initialCoalitions: Coalition[] = [
      { id: 'COL-01', name: 'Alpha Thermal Shield', type: 'thermal', members: ['RT-IUB-CORE-02', 'SW-IUB-ADMIN-01'], status: 'active', objective: 'Dissipate heat via routing load balancing' },
      { id: 'COL-02', name: 'Power Saver Mesh', type: 'power', members: ['AP-IUB-CS-09', 'SW-IUB-LIB-14'], status: 'active', objective: 'Minimize idle PoE draw during low traffic' }
    ];
    setCoalitions(initialCoalitions);

    setSystemState(prev => ({ ...prev, activeAgents: initialAgents.length }));
    addLog("International standard C2 node [IUB-PK-ALPHA] is now active.", "success");
    triggerInsight();
  }, []);

  useEffect(() => {
    const pollIntervals = agents.map(agent => {
      const freq = 800 + Math.random() * 1700;
      return setInterval(() => {
        setAgents(prev => prev.map(a => {
          if (a.id === agent.id) {
            const newTemp = Math.max(30, Math.min(85, a.metrics.cpuTemperature + (Math.random() * 2 - 1)));
            const newPoe = Math.max(0, a.metrics.poeUsage + (Math.random() * 10 - 5));
            let portsUp = a.metrics.portsUp;
            let portsDown = a.metrics.portsDown;
            if (Math.random() > 0.98 && portsUp > 0) {
              portsUp--;
              portsDown++;
              addLog(`Port FLAP detected on ${a.id}: Interface down.`, 'warning');
            } else if (Math.random() > 0.99 && portsDown > 0) {
              portsUp++;
              portsDown--;
              addLog(`Port RECOVERY on ${a.id}: Interface UP.`, 'success');
            }
            setRecentUpdates(curr => {
              const next = new Set(curr);
              next.add(a.id);
              return next;
            });
            setTimeout(() => {
              setRecentUpdates(curr => {
                const next = new Set(curr);
                next.delete(a.id);
                return next;
              });
            }, 400);
            return {
              ...a,
              metrics: { ...a.metrics, cpuTemperature: newTemp, poeUsage: Math.floor(newPoe), portsUp, portsDown },
              lastSeen: Date.now()
            };
          }
          return a;
        }));
      }, freq);
    });

    const globalInterval = setInterval(() => {
      setChartData(prev => [...prev, { 
        time: new Date().toLocaleTimeString([], { hour12: false }), 
        temp: 40 + Math.random() * 20, 
        power: 2000 + Math.random() * 500 
      }].slice(-20));
    }, 3000);

    return () => {
      pollIntervals.forEach(clearInterval);
      clearInterval(globalInterval);
    };
  }, [agents.length]);

  const triggerInsight = async () => {
    setIsLoadingInsight(true);
    const result = await getNetworkInsights(agents, anomalies, systemState);
    setAiInsight(result);
    setIsLoadingInsight(false);
  };

  const analyzeRootCause = useCallback(async (groupId: string) => {
    const group = anomalyGroups.find(g => g.id === groupId);
    if (!group || analyzingGroups.has(groupId)) return;
    setAnalyzingGroups(prev => {
      const next = new Set(prev);
      next.add(groupId);
      return next;
    });
    try {
      const affectedAgents = agents.filter(a => group.affectedAgents.includes(a.id));
      const result = await analyzeAnomalyRootCause(group.anomalies, affectedAgents);
      setAnalysisResults(prev => ({ ...prev, [groupId]: result }));
      addLog(`RCA sequence finalized for ${groupId}.`, 'success');
    } catch (error) {
      addLog(`RCA cluster failure for ${groupId}.`, 'error');
    } finally {
      setAnalyzingGroups(prev => {
        const next = new Set(prev);
        next.delete(groupId);
        return next;
      });
    }
  }, [anomalyGroups, agents, analyzingGroups, addLog]);

  const injectRandomFault = () => {
    const types = ['THERMAL_SPIKE', 'PACKET_STORM', 'POE_OVERDRAW', 'BGP_FLAP'];
    const agent = agents[Math.floor(Math.random() * agents.length)];
    const newAnomaly: Anomaly = {
      id: `ANOM-${Date.now().toString(36)}`,
      timestamp: Date.now(),
      type: types[Math.floor(Math.random() * types.length)],
      severity: Math.random() > 0.8 ? 'critical' : Math.random() > 0.5 ? 'high' : 'medium',
      description: `Irregular neural pattern detected on ${agent.id}. High confidence of hardware stress.`,
      affectedAgents: [agent.id]
    };
    setAnomalies(prev => [newAnomaly, ...prev]);
    addLog(`Critical Neural Alarm: ${newAnomaly.type} at ${agent.id}`, 'error');
  };

  const handleInspectionUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        setSelectedImage({ data: base64, mimeType: file.type });
        setIsChatOpen(true);
        setChatInput("Initiating physical visual audit on hardware node. Check for oxidation, dust, or structural failures.");
      };
      reader.readAsDataURL(file);
    }
  };

  const sendMessage = async () => {
    if (!chatInput.trim() && !selectedImage) return;
    const userMsg: Message = { 
      role: 'user', 
      content: chatInput, 
      image: selectedImage ? `data:${selectedImage.mimeType};base64,${selectedImage.data}` : undefined,
      timestamp: Date.now() 
    };
    setChatMessages(prev => [...prev, userMsg]);
    const currentInput = chatInput;
    const currentImg = selectedImage;
    setChatInput("");
    setSelectedImage(null);
    setIsTyping(true);

    try {
      const result = await queryNeuralAssistant({ 
        message: currentInput, 
        image: currentImg || undefined,
        useSearch: chatMode.search, 
        useMaps: chatMode.maps 
      });
      setChatMessages(prev => [...prev, { role: 'assistant', content: result.text, model: result.model, sources: result.sources, timestamp: Date.now() }]);
    } catch (e) {
      addLog("Neural cluster link failure: Timeout.", "error");
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex h-screen bg-[#020617] text-slate-200 selection:bg-blue-500/30 font-sans overflow-hidden">
      {/* Sidebar Navigation */}
      <aside className="w-72 border-r border-slate-800/50 flex flex-col p-6 z-30 bg-[#020617]/95 backdrop-blur-xl relative">
        <div className="flex items-center gap-4 px-2 mb-10">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center border border-blue-400/20 shadow-lg shadow-blue-900/20">
            <Shield className="text-white w-6 h-6 animate-pulse" />
          </div>
          <div>
            <span className="font-black text-2xl tracking-tighter text-white">EAI-PNC</span>
            <div className="text-[10px] font-black text-blue-500 tracking-[0.3em] uppercase opacity-80">IUB Command Center</div>
          </div>
        </div>

        <nav className="flex-1 space-y-4">
          <SidebarItem icon={<Activity className="w-5 h-5" />} label="Mission HUD" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <SidebarItem icon={<MapIcon className="w-5 h-5" />} label="Sector Map" active={activeTab === 'map'} onClick={() => setActiveTab('map')} />
          <SidebarItem icon={<Network className="w-5 h-5" />} label="Fleet Matrix" active={activeTab === 'agents'} onClick={() => setActiveTab('agents')} />
          <SidebarItem icon={<ShieldAlert className="w-5 h-5" />} label="Anomaly Matrix" active={activeTab === 'anomalies'} onClick={() => setActiveTab('anomalies')} badge={anomalies.length} />
          <SidebarItem icon={<Terminal className="w-5 h-5" />} label="System Trace" active={activeTab === 'logs'} onClick={() => setActiveTab('logs')} />
        </nav>

        <div className="mt-auto pt-8 border-t border-slate-800/50 space-y-4">
           <div className="p-4 bg-slate-900/40 rounded-2xl border border-slate-800">
             <div className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Policy Actuator</div>
             <div className="flex gap-1 bg-slate-950 p-1 rounded-xl">
               {['PERF', 'BAL', 'SAFE'].map(p => (
                 <button 
                  key={p} 
                  onClick={() => {
                    setCurrentPolicy(p);
                    addLog(`Deploying global ${p} policy across node.`, 'info');
                  }}
                  className={`flex-1 py-2 rounded-lg text-[9px] font-black transition-all ${currentPolicy.startsWith(p) ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                 >
                   {p}
                 </button>
               ))}
             </div>
           </div>
           
           <label className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-indigo-900/20 cursor-pointer active:scale-95">
              <Camera className="w-4 h-4" /> Physical Probe
              <input type="file" className="hidden" accept="image/*" onChange={handleInspectionUpload} />
           </label>
           
           <button onClick={injectRandomFault} className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all active:scale-95 shadow-lg shadow-rose-900/20">
              <AlertTriangle className="w-4 h-4" /> Stress Test
           </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col relative overflow-hidden">
        <header className="h-20 border-b border-slate-800/50 flex items-center justify-between px-10 bg-slate-950/60 backdrop-blur-md sticky top-0 z-20">
          <div className="flex items-center gap-8">
            <div className="flex flex-col">
              <h1 className="text-sm font-black uppercase tracking-[0.3em] text-slate-400">
                Islamia University of Bahawalpur [PK-NODE-71]
              </h1>
              <span className="text-[9px] font-bold text-blue-500 uppercase flex items-center gap-4">
                <span className="flex items-center gap-1"><Wifi className="w-3 h-3 animate-pulse" /> Neural Stream: ACTIVE</span>
                <span className="text-slate-600">|</span>
                <span className="flex items-center gap-1"><Radio className="w-3 h-3" /> Baghdad-ul-Jadeed CORE</span>
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-8 border-r border-slate-800 pr-8">
               <div className="flex flex-col items-end">
                <span className="text-[9px] font-black text-slate-500 uppercase">Live Jitter</span>
                <span className="text-xs font-mono font-bold text-emerald-400">0.02ms</span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-[9px] font-black text-slate-500 uppercase">Sync Health</span>
                <span className="text-xs font-mono font-bold text-white">99.992%</span>
              </div>
            </div>
            <button 
              onClick={() => setIsChatOpen(!isChatOpen)}
              className={`flex items-center gap-3 px-6 py-2.5 rounded-xl border font-black text-[10px] uppercase tracking-widest transition-all ${isChatOpen ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-900/40' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'}`}
            >
              <BrainCircuit className="w-4 h-4" /> Neural Assistant
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-10 bg-[radial-gradient(circle_at_50%_0%,_#0f172a_0%,_transparent_60%)] relative">
          
          {activeTab === 'dashboard' && (
            <div className="max-w-7xl mx-auto space-y-10 animate-in fade-in slide-in-from-top-4 duration-700 pb-20">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                 {[
                   { label: 'Thermal Gradient', val: `${systemState.globalTemperature.toFixed(1)}°C`, icon: <Cpu className="w-4 h-4 text-blue-500" />, sub: 'STABLE SIGNAL', color: 'blue' },
                   { label: 'Power Matrix', val: `${systemState.totalPowerUsage}W`, icon: <Zap className="w-4 h-4 text-yellow-500" />, sub: 'ACTIVE DRAW', color: 'yellow' },
                   { label: 'Neural Throughput', val: '12.42 G', icon: <Waves className="w-4 h-4 text-indigo-500" />, sub: 'MULTI-TENANT', color: 'indigo' },
                   { label: 'System Integrity', val: '99.98%', icon: <ShieldCheck className="w-4 h-4 text-emerald-500" />, sub: 'NOMINAL HEALTH', color: 'emerald' },
                 ].map((stat, i) => (
                   <div key={i} className={`bg-slate-900/60 border border-slate-800 p-6 rounded-[2rem] group hover:border-${stat.color}-500/40 transition-all shadow-xl`}>
                      <div className="flex justify-between items-start mb-4">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{stat.label}</span>
                        {stat.icon}
                      </div>
                      <div className="text-3xl font-black text-white">{stat.val}</div>
                      <div className={`mt-4 text-[9px] font-bold text-${stat.color}-500 flex items-center gap-2`}>
                        <div className={`w-1.5 h-1.5 rounded-full bg-${stat.color}-500 animate-pulse`}></div>
                        {stat.sub}
                      </div>
                   </div>
                 ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                 <div className="lg:col-span-2 bg-slate-900/40 border border-slate-800 rounded-[2.5rem] p-10 shadow-2xl overflow-hidden relative group">
                    <div className="absolute inset-0 bg-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                    <div className="flex items-center justify-between mb-10 relative z-10">
                       <h3 className="text-sm font-black uppercase tracking-[0.3em] flex items-center gap-4 text-slate-400">
                         <ChartIcon className="w-5 h-5 text-blue-500" /> Neural State Telemetry
                       </h3>
                       <div className="flex gap-2">
                         <span className="px-3 py-1 rounded-full bg-blue-500/10 text-[9px] font-black text-blue-400 border border-blue-500/20">LIVE TELEMETRY</span>
                       </div>
                    </div>
                    <div className="h-[350px] relative z-10">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData}>
                          <defs>
                            <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                            </linearGradient>
                            <linearGradient id="colorPower" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.1}/>
                              <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                          <XAxis dataKey="time" hide />
                          <YAxis stroke="#475569" fontSize={10} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={{ backgroundColor: '#020617', border: '1px solid #1e293b', borderRadius: '16px', fontSize: '10px' }} />
                          <Area type="monotone" dataKey="temp" stroke="#3b82f6" strokeWidth={4} fillOpacity={1} fill="url(#colorTemp)" animationDuration={1000} />
                          <Area type="monotone" dataKey="power" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#colorPower)" strokeDasharray="5 5" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                 </div>

                 <div className="space-y-8">
                    <div className="bg-slate-900/80 backdrop-blur-md border border-indigo-500/30 rounded-[2rem] p-8 relative overflow-hidden group shadow-2xl">
                       <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
                       <div className="flex items-center gap-4 mb-6">
                         <div className="p-3 rounded-2xl bg-indigo-600/20 border border-indigo-500/30">
                            <BrainCircuit className="w-5 h-5 text-indigo-400" />
                         </div>
                         <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Architect Analysis</span>
                       </div>
                       <div className="text-xs text-slate-300 leading-relaxed font-medium min-h-[160px] max-h-[250px] overflow-y-auto custom-scrollbar">
                         {isLoadingInsight ? (
                           <div className="space-y-3 animate-pulse">
                             <div className="h-3 bg-slate-800 rounded-full w-full"></div>
                             <div className="h-3 bg-slate-800 rounded-full w-5/6"></div>
                             <div className="h-3 bg-slate-800 rounded-full w-4/6"></div>
                           </div>
                         ) : (
                           aiInsight.split('\n').map((line, i) => (
                            <p key={i} className="mb-3 border-l-2 border-indigo-500/20 pl-4 transition-all hover:border-indigo-500">
                              {line.replace(/\*+/g, '')}
                            </p>
                           ))
                         )}
                       </div>
                       <button 
                         onClick={triggerInsight} 
                         disabled={isLoadingInsight}
                         className="w-full mt-6 py-4 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-2xl transition-all active:scale-95 flex items-center justify-center gap-2"
                       >
                         <RefreshCcw className={`w-4 h-4 ${isLoadingInsight ? 'animate-spin' : ''}`} /> Recalculate
                       </button>
                    </div>

                    <div className="bg-slate-900/40 border border-slate-800 rounded-[2rem] p-8 shadow-xl">
                       <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-6 flex items-center gap-3">
                         <Layers className="w-4 h-4 text-emerald-500" /> Active Coalitions
                       </h3>
                       <div className="space-y-3">
                         {coalitions.map(col => (
                           <div key={col.id} className="p-4 rounded-2xl bg-slate-950/50 border border-slate-800 hover:border-blue-500/30 transition-all cursor-default">
                              <div className="flex justify-between items-center mb-2">
                                <span className="text-[10px] font-black text-white">{col.name}</span>
                                <span className="text-[8px] font-black text-blue-500 uppercase">{col.type}</span>
                              </div>
                              <div className="text-[9px] text-slate-500 leading-tight">{col.objective}</div>
                              <div className="mt-3 flex gap-1">
                                {col.members.map(m => (
                                  <div key={m} title={m} className="w-6 h-6 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-[7px] font-black text-slate-400">
                                    {m.split('-').pop()}
                                  </div>
                                ))}
                              </div>
                           </div>
                         ))}
                       </div>
                    </div>
                 </div>
              </div>
            </div>
          )}

          {activeTab === 'map' && (
            <div className="max-w-7xl mx-auto h-[800px] flex flex-col gap-8 animate-in fade-in zoom-in-95 duration-700 pb-20">
               <div className="bg-slate-900/40 border border-slate-800 rounded-[2.5rem] p-10 flex-1 relative overflow-hidden shadow-2xl">
                  <div className="absolute inset-0 opacity-[0.03] bg-[url('https://www.iub.edu.pk/images/logo.png')] bg-center bg-no-repeat bg-contain filter grayscale invert"></div>
                  <div className="relative z-10 flex flex-col h-full">
                     <div className="flex justify-between items-start mb-10">
                        <div className="flex items-center gap-4">
                           <div className="p-4 rounded-3xl bg-blue-600/20 border border-blue-500/30">
                              <MapIcon className="w-6 h-6 text-blue-400" />
                           </div>
                           <div>
                              <h2 className="text-2xl font-black text-white">Campus Spatial Grid</h2>
                              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Islamia University Bahawalpur - Baghdad-ul-Jadeed Node</p>
                           </div>
                        </div>
                        <div className="flex gap-4">
                           <div className="px-5 py-2 rounded-2xl bg-slate-950 border border-slate-800 text-[10px] font-black uppercase text-blue-400 flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-blue-500 animate-ping"></div>
                              4 Active Sectors
                           </div>
                        </div>
                     </div>
                     
                     <div className="flex-1 bg-slate-950/60 rounded-[3rem] border border-slate-800 flex items-center justify-center relative overflow-hidden group">
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,_#1e293b_1px,transparent_1px)] bg-[size:40px_40px]"></div>
                        {agents.map((a, i) => (
                           <div key={a.id} className="absolute flex flex-col items-center group/marker cursor-pointer transition-all duration-700" style={{ 
                             left: `${20 + i * 20}%`, 
                             top: `${30 + (i % 2) * 20}%` 
                           }} onClick={() => setSelectedAgent(a)}>
                              <div className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center bg-slate-900 shadow-2xl transition-all duration-500 group-hover/marker:scale-125 group-hover/marker:shadow-blue-500/20 ${a.metrics.cpuTemperature > 50 ? 'border-rose-500 animate-pulse' : 'border-blue-500'}`}>
                                 {ICONS[a.type]}
                              </div>
                              <div className="mt-3 px-4 py-2 rounded-xl bg-slate-950/90 border border-slate-800 text-[9px] font-black text-white opacity-0 group-hover/marker:opacity-100 transition-all translate-y-2 group-hover/marker:translate-y-0 backdrop-blur-md">
                                 {a.id} • {a.metrics.cpuTemperature.toFixed(0)}°C
                              </div>
                           </div>
                        ))}
                        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20">
                           <path d="M 25% 35% L 45% 55% L 65% 35% L 85% 55%" fill="none" stroke="#3b82f6" strokeWidth="2" strokeDasharray="10,10" className="animate-[dash_20s_linear_infinite]" />
                        </svg>
                     </div>
                  </div>
               </div>
            </div>
          )}

          {activeTab === 'agents' && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 max-w-7xl mx-auto h-[800px] animate-in fade-in duration-700 pb-20">
              <div className="lg:col-span-1 bg-slate-900/40 border border-slate-800 rounded-[2.5rem] p-8 flex flex-col overflow-hidden shadow-xl">
                <div className="relative mb-8">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                  <input type="text" placeholder="Filter Neural Matrix..." className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-12 pr-4 py-4 text-xs font-bold outline-none focus:border-blue-500/50 transition-all" />
                </div>
                <div className="flex-1 overflow-y-auto space-y-4 custom-scrollbar pr-2">
                  {agents.map(a => {
                    const isUpdated = recentUpdates.has(a.id);
                    return (
                      <div key={a.id} onClick={() => setSelectedAgent(a)} className={`p-5 rounded-2xl border transition-all duration-300 cursor-pointer group relative overflow-hidden ${selectedAgent?.id === a.id ? 'bg-blue-600/10 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.15)]' : 'bg-slate-950 border-slate-800 hover:border-slate-600'} ${isUpdated ? 'scale-[1.01] border-blue-400/50 bg-blue-500/5' : ''}`}>
                         {/* Hover Metrics Tooltip Overlay */}
                         <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all duration-500 p-5 flex flex-col justify-center gap-3 z-10 pointer-events-none">
                            <div className="flex items-center gap-2 mb-1">
                               <BarChart2 className="w-3 h-3 text-blue-400" />
                               <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest border-b border-blue-500/20 flex-1">Neural Telemetry</span>
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                               <div className="flex flex-col">
                                  <span className="text-[7px] text-slate-500 uppercase font-bold tracking-tighter">Thermal Core</span>
                                  <span className="text-[11px] font-mono font-bold text-white tabular-nums">{a.metrics.cpuTemperature.toFixed(1)}°C</span>
                               </div>
                               <div className="flex flex-col">
                                  <span className="text-[7px] text-slate-500 uppercase font-bold tracking-tighter">PoE Matrix</span>
                                  <span className="text-[11px] font-mono font-bold text-white tabular-nums">{a.metrics.poeUsage}W</span>
                               </div>
                               <div className="flex flex-col">
                                  <span className="text-[7px] text-slate-500 uppercase font-bold tracking-tighter">Bit Error Rate</span>
                                  <span className="text-[11px] font-mono font-bold text-white tabular-nums">{a.metrics.bitErrorRate.toFixed(4)}%</span>
                               </div>
                               <div className="flex flex-col">
                                  <span className="text-[7px] text-slate-500 uppercase font-bold tracking-tighter">Ports (U/D)</span>
                                  <span className="text-[11px] font-mono font-bold text-white tabular-nums">{a.metrics.portsUp}/{a.metrics.portsDown}</span>
                               </div>
                            </div>
                            <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between">
                               <div className="flex items-center gap-1.5">
                                  <div className={`w-1.5 h-1.5 rounded-full ${a.status === AgentStatus.ERROR ? 'bg-rose-500' : 'bg-emerald-500'} animate-pulse`}></div>
                                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{a.status}</span>
                               </div>
                               <span className="text-[8px] font-black text-blue-500/60 uppercase">EAI-PNC Layer-7</span>
                            </div>
                         </div>

                         <div className="flex justify-between items-start mb-3">
                            <div className={`p-2.5 rounded-xl bg-slate-900 ${a.metrics.cpuTemperature > 55 ? 'text-rose-400 border-rose-500/30' : 'text-blue-400 border-blue-500/30'} border transition-all`}>
                              {ICONS[a.type]}
                            </div>
                            <div className="flex flex-col items-end">
                              <span className={`text-[8px] font-black px-2 py-1 rounded-full ${STATUS_COLORS[a.status]}`}>{a.status}</span>
                              <div className={`w-1.5 h-1.5 rounded-full ${isUpdated ? 'bg-blue-400' : 'bg-emerald-500'} mt-2 transition-colors duration-300 animate-pulse`} title="Neural Link Active"></div>
                            </div>
                         </div>
                         <div className="flex justify-between items-center">
                            <div className="text-sm font-black text-white group-hover:text-blue-400 transition-colors">{a.id}</div>
                            <div className={`text-[9px] font-mono font-bold transition-all ${isUpdated ? 'text-blue-400 scale-110' : 'text-slate-500'}`}>{a.metrics.cpuTemperature.toFixed(1)}°C</div>
                         </div>
                         <div className="text-[9px] font-bold text-slate-500 uppercase mt-1 truncate">{a.location}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3">
                {selectedAgent ? (
                  <div className="bg-slate-900/40 border border-slate-800 rounded-[3rem] p-12 h-full flex flex-col animate-in fade-in slide-in-from-right-8 duration-500 overflow-y-auto custom-scrollbar shadow-2xl relative">
                     <div className="absolute top-12 right-12 flex gap-4">
                        <div className="flex flex-col items-end">
                           <div className="text-4xl font-black font-mono text-white mb-1">94%</div>
                           <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Neural Health</div>
                        </div>
                     </div>
                     
                     <div className="flex items-center gap-10 mb-16">
                        <div className="w-32 h-32 rounded-[2.5rem] bg-slate-950 border border-slate-800 flex items-center justify-center shadow-2xl text-blue-500 ring-4 ring-blue-500/5 relative">
                           {React.cloneElement(ICONS[selectedAgent.type] as any, { className: 'w-16 h-16' })}
                           <div className="absolute -bottom-2 -right-2 w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-white border-4 border-slate-950">
                              <ShieldCheck className="w-5 h-5" />
                           </div>
                        </div>
                        <div>
                           <div className="text-[10px] font-black text-blue-500 uppercase tracking-[0.4em] mb-3">Live Fleet Interface</div>
                           <h2 className="text-6xl font-black text-white tracking-tighter mb-4">{selectedAgent.id}</h2>
                           <div className="flex items-center gap-4">
                             <span className="px-5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-[10px] font-black text-blue-400 uppercase tracking-widest">{selectedAgent.type} Node</span>
                             <div className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest border-l border-slate-800 pl-4">
                                <MapPin className="w-3 h-3" /> {selectedAgent.location}
                             </div>
                           </div>
                        </div>
                     </div>

                     <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
                        {[
                          { label: 'Thermal Sensor', val: `${selectedAgent.metrics.cpuTemperature.toFixed(1)}°C`, icon: <Activity className="w-4 h-4" />, progress: (selectedAgent.metrics.cpuTemperature / 100) * 100, color: selectedAgent.metrics.cpuTemperature > 55 ? 'rose' : 'blue' },
                          { label: 'Voltage Ingress', val: `${selectedAgent.metrics.voltage}V`, icon: <Zap className="w-4 h-4" />, progress: 75, color: 'yellow' },
                          { label: 'Ports (UP/DOWN)', val: `${selectedAgent.metrics.portsUp}/${selectedAgent.metrics.portsDown}`, icon: <Network className="w-4 h-4" />, progress: (selectedAgent.metrics.portsUp / (selectedAgent.metrics.portsUp + selectedAgent.metrics.portsDown)) * 100, color: 'emerald' },
                        ].map((metric, i) => (
                           <div key={i} className="bg-slate-950/60 p-8 rounded-[2rem] border border-slate-800 group hover:border-slate-700 transition-all">
                              <div className="flex items-center justify-between mb-4">
                                 <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{metric.label}</div>
                                 <div className={`text-${metric.color}-500`}>{metric.icon}</div>
                              </div>
                              <div className="text-4xl font-black text-white mb-4 transition-all duration-300 tabular-nums">{metric.val}</div>
                              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                 <div className={`h-full bg-${metric.color}-500 transition-all duration-1000`} style={{width: `${metric.progress}%`}}></div>
                              </div>
                           </div>
                        ))}
                     </div>

                     <div className="mt-auto grid grid-cols-2 md:grid-cols-4 gap-6">
                        {[
                          { label: 'REBOOT', icon: <RotateCcw />, color: 'rose' },
                          { label: 'DIAGNOSE', icon: <Stethoscope />, color: 'emerald' },
                          { label: 'RE-SYNC', icon: <RefreshCcw />, color: 'indigo' },
                          { label: 'FIRMWARE', icon: <DownloadCloud />, color: 'blue' }
                        ].map(btn => (
                          <button key={btn.label} className={`flex flex-col items-center justify-center p-8 bg-slate-950/40 border border-slate-800 rounded-[2.5rem] hover:bg-${btn.color}-600/10 hover:border-${btn.color}-500/30 transition-all group shadow-xl hover:shadow-${btn.color}-900/10`}>
                             <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center text-slate-600 group-hover:text-white group-hover:bg-slate-800 transition-all mb-4">
                                {React.cloneElement(btn.icon as any, { className: 'w-6 h-6' })}
                             </div>
                             <span className="text-[10px] font-black text-white uppercase tracking-widest">{btn.label}</span>
                          </button>
                        ))}
                     </div>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center bg-slate-900/10 border-2 border-dashed border-slate-800 rounded-[3rem] text-slate-600 group hover:bg-slate-900/20 transition-all duration-500">
                    <div className="w-24 h-24 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mb-10 group-hover:scale-110 transition-all">
                       <Monitor className="w-10 h-10 opacity-20" />
                    </div>
                    <span className="text-[11px] font-black uppercase tracking-[0.6em] animate-pulse">Select Interface Matrix</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'anomalies' && (
            <div className="max-w-7xl mx-auto space-y-12 animate-in slide-in-from-bottom-10 duration-700 pb-20">
               <div className="flex justify-between items-end">
                  <div>
                    <h2 className="text-4xl font-black text-white uppercase tracking-tighter">Anomaly Matrix</h2>
                    <p className="text-[10px] text-blue-500 font-bold uppercase tracking-[0.4em] mt-2">Correlation Engine Active • Layer-7 Inspection</p>
                  </div>
                  <div className="flex gap-4">
                     <div className="px-6 py-4 bg-slate-900/60 border border-slate-800 rounded-2xl flex items-center gap-4 shadow-xl">
                        <AlertTriangle className="w-5 h-5 text-rose-500" />
                        <div className="flex flex-col">
                           <span className="text-xl font-black text-white leading-none">{anomalies.length}</span>
                           <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Active Alerts</span>
                        </div>
                     </div>
                     <div className="px-6 py-4 bg-slate-900/60 border border-slate-800 rounded-2xl flex items-center gap-4 shadow-xl">
                        <Link2 className="w-5 h-5 text-blue-500" />
                        <div className="flex flex-col">
                           <span className="text-xl font-black text-white leading-none">{anomalyGroups.length}</span>
                           <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Clusters</span>
                        </div>
                     </div>
                  </div>
               </div>

               {anomalyGroups.length === 0 ? (
                 <div className="h-[600px] flex flex-col items-center justify-center bg-slate-900/20 border-2 border-dashed border-slate-800 rounded-[4rem]">
                    <ShieldCheck className="w-24 h-24 text-emerald-500/20 mb-10" />
                    <div className="text-center">
                       <h2 className="text-2xl font-black text-white uppercase tracking-widest mb-3">Global System Nominal</h2>
                       <p className="text-[10px] text-slate-600 font-bold uppercase tracking-[0.4em]">Zero active threats detected across IUB neural mesh</p>
                    </div>
                 </div>
               ) : (
                 <div className="space-y-10">
                    {anomalyGroups.map(group => (
                      <div key={group.id} className="bg-slate-900/40 border border-slate-800 rounded-[3rem] p-12 relative overflow-hidden group hover:border-blue-500/30 transition-all shadow-2xl">
                         <div className={`absolute top-0 right-0 w-3 h-full ${group.severity === 'critical' ? 'bg-rose-500 animate-pulse' : 'bg-blue-500 opacity-50'}`}></div>
                         
                         <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
                            <div className="space-y-10">
                               <div className="flex justify-between items-center">
                                  <div className="flex items-center gap-4">
                                     <div className="p-3 bg-blue-600/10 border border-blue-500/30 rounded-2xl">
                                        <Layers className="w-5 h-5 text-blue-400" />
                                     </div>
                                     <span className="text-xl font-black text-white uppercase tracking-tighter">{group.id}</span>
                                  </div>
                                  <span className="text-[10px] font-mono text-slate-500 bg-slate-950 px-3 py-1 rounded-lg border border-slate-800">{new Date(group.startTime).toLocaleTimeString()}</span>
                               </div>
                               
                               <div className="p-8 bg-slate-950/80 rounded-[2.5rem] border border-indigo-500/20 relative overflow-hidden group/rca">
                                  <div className="absolute inset-0 bg-indigo-500/5 opacity-0 group-hover/rca:opacity-100 transition-opacity"></div>
                                  <div className="flex items-center justify-between mb-6 relative z-10">
                                     <div className="flex items-center gap-3">
                                        <BrainCircuit className="w-5 h-5 text-indigo-400" />
                                        <span className="text-[10px] font-black uppercase text-indigo-400 tracking-widest">Neural RCA</span>
                                     </div>
                                     {group.rootCause && <span className="text-[9px] font-black text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded">{group.confidence}% CONF</span>}
                                  </div>
                                  
                                  <div className="min-h-[80px] relative z-10">
                                     {group.isAnalyzing ? (
                                        <div className="flex items-center gap-3 text-[10px] font-black text-indigo-400 animate-pulse">
                                           <Loader2 className="w-4 h-4 animate-spin" /> Performing Layer-7 Trace...
                                        </div>
                                     ) : group.rootCause ? (
                                        <p className="text-sm text-slate-200 font-medium leading-relaxed italic border-l-2 border-indigo-500/30 pl-6">
                                           "{group.rootCause}"
                                        </p>
                                     ) : (
                                        <button 
                                          onClick={() => analyzeRootCause(group.id)}
                                          className="w-full flex items-center justify-center gap-3 py-4 border border-dashed border-indigo-500/30 rounded-2xl text-[10px] font-black text-indigo-400 hover:bg-indigo-500/10 transition-all uppercase tracking-widest"
                                        >
                                           <Play className="w-3 h-3" /> Trigger Trace Sequence
                                        </button>
                                     )}
                                  </div>
                               </div>

                               <div>
                                  <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-6 border-b border-slate-800 pb-2">Correlation Path</div>
                                  <div className="flex flex-wrap gap-3">
                                     {group.affectedAgents.map(aId => (
                                        <button key={aId} onClick={() => setSelectedAgent(agents.find(ag => ag.id === aId) || null)} className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-[9px] font-mono font-bold text-slate-400 hover:text-blue-400 hover:border-blue-500/30 transition-all flex items-center gap-3">
                                           <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                           {aId}
                                        </button>
                                     ))}
                                  </div>
                               </div>
                            </div>

                            <div className="lg:col-span-2 flex flex-col">
                               <div className="flex items-center justify-between mb-8">
                                  <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Event Chain Log ({group.anomalies.length} incidents)</div>
                               </div>
                               <div className="space-y-4 flex-1 max-h-[450px] overflow-y-auto custom-scrollbar pr-6">
                                  {group.anomalies.map(a => {
                                     // Find primary affected agent for metrics overlay
                                     const primaryAgent = agents.find(ag => ag.id === a.affectedAgents[0]);
                                     
                                     return (
                                     <div key={a.id} className="p-6 bg-slate-950/40 rounded-3xl border border-slate-800/50 hover:bg-slate-900/80 transition-all flex gap-6 relative group/incident">
                                        
                                        {/* Hover Telemetry Snapshot Overlay */}
                                        {primaryAgent && (
                                          <div className="absolute right-6 top-1/2 -translate-y-1/2 bg-slate-950/95 backdrop-blur-xl border border-slate-800 rounded-2xl p-4 opacity-0 group-hover/incident:opacity-100 transition-all duration-300 pointer-events-none z-20 shadow-2xl flex flex-col gap-2 min-w-[180px]">
                                             <div className="flex items-center gap-2 mb-1 border-b border-slate-800 pb-2">
                                                <Activity className="w-3 h-3 text-indigo-400" />
                                                <span className="text-[9px] font-black text-white uppercase tracking-widest">{primaryAgent.id} Snapshot</span>
                                             </div>
                                             <div className="flex justify-between items-center text-[10px]">
                                                <div className="flex items-center gap-1.5 text-slate-500 font-bold uppercase tracking-tighter">
                                                   <Thermometer className="w-2.5 h-2.5" /> Temp
                                                </div>
                                                <span className="text-white font-mono font-bold tabular-nums">{primaryAgent.metrics.cpuTemperature.toFixed(1)}°C</span>
                                             </div>
                                             <div className="flex justify-between items-center text-[10px]">
                                                <div className="flex items-center gap-1.5 text-slate-500 font-bold uppercase tracking-tighter">
                                                   <Zap className="w-2.5 h-2.5" /> PoE
                                                </div>
                                                <span className="text-white font-mono font-bold tabular-nums">{primaryAgent.metrics.poeUsage}W</span>
                                             </div>
                                             <div className="flex justify-between items-center text-[10px]">
                                                <div className="flex items-center gap-1.5 text-slate-500 font-bold uppercase tracking-tighter">
                                                   <Binary className="w-2.5 h-2.5" /> BER
                                                </div>
                                                <span className="text-white font-mono font-bold tabular-nums">{primaryAgent.metrics.bitErrorRate.toFixed(4)}%</span>
                                             </div>
                                          </div>
                                        )}

                                        <div className={`shrink-0 w-12 h-12 rounded-2xl ${SEVERITY_COLORS[a.severity]} flex items-center justify-center border transition-transform group-hover/incident:scale-110`}>
                                           <AlertTriangle className="w-5 h-5" />
                                        </div>
                                        <div className="flex-1">
                                           <div className="flex justify-between items-center mb-2">
                                              <h4 className="text-sm font-black text-white uppercase tracking-tight group-hover/incident:text-blue-400 transition-colors">{a.type}</h4>
                                              <span className="text-[10px] font-mono text-slate-600 group-hover/incident:text-slate-400 transition-colors">{new Date(a.timestamp).toLocaleTimeString()}</span>
                                           </div>
                                           <p className="text-xs text-slate-500 leading-relaxed font-medium line-clamp-2">{a.description}</p>
                                        </div>
                                     </div>
                                  )})}
                               </div>
                               
                               <div className="flex gap-4 mt-10">
                                  <button className="flex-1 py-5 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-2xl transition-all shadow-xl shadow-blue-900/40 active:scale-[0.98] flex items-center justify-center gap-3">
                                     <RefreshCcw className="w-4 h-4" /> Initiate Adaptive Recovery
                                  </button>
                                  <button className="px-8 py-5 bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-black uppercase tracking-widest rounded-2xl transition-all flex items-center gap-3">
                                     <Share2 className="w-4 h-4" /> Dispatch Report
                                  </button>
                               </div>
                            </div>
                         </div>
                      </div>
                    ))}
                 </div>
               )}
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="max-w-7xl mx-auto h-[800px] bg-slate-900/40 border border-slate-800 rounded-[3rem] flex flex-col overflow-hidden shadow-2xl animate-in fade-in duration-700 pb-20">
               <div className="px-12 py-10 border-b border-slate-800 bg-slate-950/60 flex justify-between items-center">
                  <div className="flex items-center gap-6">
                     <div className="w-4 h-4 rounded-full bg-blue-500 animate-pulse ring-4 ring-blue-500/20"></div>
                     <div>
                        <span className="text-sm font-black uppercase tracking-[0.4em] text-white">Kernel Event Trace</span>
                        <div className="text-[9px] font-bold text-slate-500 uppercase mt-1 tracking-widest">Real-time Layer-7 Telemetry</div>
                     </div>
                  </div>
                  <div className="flex items-center gap-8">
                     <div className="flex flex-col items-end">
                        <span className="text-[9px] font-mono text-slate-600 uppercase">Buffer Pool</span>
                        <span className="text-xs font-black text-white">12.4 MB / 128 MB</span>
                     </div>
                     <button className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-[10px] font-black text-white uppercase tracking-widest rounded-xl transition-all flex items-center gap-3">
                        <DownloadCloud className="w-4 h-4" /> Dump Binary
                     </button>
                  </div>
               </div>
               <div className="flex-1 overflow-y-auto p-12 font-mono text-[11px] custom-scrollbar bg-[#020617]/40 leading-relaxed">
                  {logs.map((l, i) => (
                    <div key={i} className="flex gap-12 py-4 border-b border-slate-800/30 group hover:bg-slate-800/20 px-8 rounded-2xl transition-all cursor-default">
                       <span className="text-slate-600 shrink-0 select-none opacity-50">[{new Date(l.time).toLocaleTimeString()}]</span>
                       <span className={`w-32 shrink-0 font-black uppercase tracking-tighter ${l.type === 'error' ? 'text-rose-500' : l.type === 'success' ? 'text-emerald-500' : 'text-blue-500'}`}>
                          {l.type === 'error' ? '>> FAIL' : l.type === 'success' ? '>> OK' : '>> INFO'}
                       </span>
                       <span className="text-slate-300 group-hover:text-white transition-colors">{l.msg}</span>
                    </div>
                  ))}
               </div>
            </div>
          )}

          {/* Formal Credit Footer */}
          <footer className="mt-20 border-t border-slate-800/50 pt-10 pb-20 flex flex-col items-center gap-6 opacity-60 hover:opacity-100 transition-opacity">
             <div className="flex items-center gap-6">
                <div className="w-px h-10 bg-gradient-to-b from-transparent via-slate-700 to-transparent"></div>
                <div className="text-center">
                   <div className="text-[10px] font-black text-slate-500 uppercase tracking-[0.5em] mb-2">design and developed by</div>
                   <div className="text-xl font-black text-white tracking-tighter">Mr. Zeeshan Javed</div>
                   <div className="text-[9px] font-bold text-blue-500 uppercase tracking-widest mt-1">AI system Lead Engineer</div>
                </div>
                <div className="w-px h-10 bg-gradient-to-b from-transparent via-slate-700 to-transparent"></div>
             </div>
             <div className="flex gap-6">
                <span className="text-[8px] font-black text-slate-600 uppercase tracking-widest">© 2024 EAI-PNC CORE</span>
                <span className="text-[8px] font-black text-slate-600 uppercase tracking-widest">INTERNATIONAL STANDARD V4.9</span>
             </div>
          </footer>
        </div>
      </main>

      {/* Advanced Neural Assistant Floating Panel */}
      {isChatOpen && (
        <div className="fixed top-24 right-12 bottom-12 w-[520px] bg-[#020617]/95 border border-slate-800/60 backdrop-blur-3xl rounded-[3.5rem] shadow-[0_50px_150px_rgba(0,0,0,0.9)] z-50 flex flex-col overflow-hidden animate-in slide-in-from-right-10 duration-500">
           <div className="p-10 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
              <div className="flex items-center gap-6">
                 <div className="w-14 h-14 rounded-2xl bg-blue-600/10 border border-blue-500/30 flex items-center justify-center relative">
                    <BrainCircuit className="w-8 h-8 text-blue-400" />
                    <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-4 border-slate-950"></div>
                 </div>
                 <div>
                    <h3 className="text-base font-black uppercase tracking-[0.2em] text-white">Neural Hub</h3>
                    <div className="text-[10px] font-black text-blue-500 tracking-[0.3em] uppercase mt-1">PK-CORE-ALPHA-01</div>
                 </div>
              </div>
              <button onClick={() => setIsChatOpen(false)} className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 hover:text-white transition-all flex items-center justify-center active:scale-90"><X className="w-6 h-6" /></button>
           </div>

           <div className="flex gap-3 p-6 bg-slate-950/40 border-b border-slate-800/50">
              <button onClick={() => setChatMode(p => ({...p, search: !p.search}))} className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${chatMode.search ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'bg-slate-900 text-slate-500 hover:bg-slate-800'}`}><Globe className="w-4 h-4" /> Global Search</button>
              <button onClick={() => setChatMode(p => ({...p, maps: !p.maps}))} className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-3 ${chatMode.maps ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/20' : 'bg-slate-900 text-slate-500 hover:bg-slate-800'}`}><MapPin className="w-4 h-4" /> Spatial Maps</button>
           </div>

           <div className="flex-1 overflow-y-auto p-10 space-y-10 custom-scrollbar bg-[radial-gradient(circle_at_50%_0%,_rgba(30,58,138,0.1)_0%,_transparent_100%)]">
              {chatMessages.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center opacity-40 text-center gap-8">
                   <div className="w-24 h-24 rounded-full border-2 border-dashed border-slate-800 flex items-center justify-center">
                      <MessageSquare className="w-10 h-10 stroke-[1px]" />
                   </div>
                   <div className="max-w-[280px] space-y-4">
                      <p className="text-xs font-black uppercase tracking-[0.4em] text-blue-500">Neural Link Active</p>
                      <p className="text-[11px] leading-relaxed font-medium text-slate-400">Interrogate system metrics, initiate physical audits, or request strategic global policy deployments.</p>
                   </div>
                </div>
              )}
              {chatMessages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-6`}>
                   <div className={`max-w-[85%] space-y-3 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                      {m.image && <img src={m.image} className="rounded-3xl border border-slate-800 max-w-full shadow-2xl mb-4" />}
                      <div className={`px-8 py-5 rounded-[2.5rem] text-sm leading-relaxed shadow-xl ${m.role === 'user' ? 'bg-blue-600 text-white font-bold' : 'bg-slate-900/80 border border-slate-800 text-slate-200 font-medium backdrop-blur-md'}`}>
                         {m.content}
                         {m.sources && m.sources.length > 0 && (
                            <div className="mt-6 pt-4 border-t border-slate-800 flex flex-wrap gap-3">
                               {m.sources.map((s, si) => (
                                 <a key={si} href={s.web?.uri} target="_blank" className="text-[9px] font-black uppercase tracking-widest text-blue-400 hover:text-blue-300 flex items-center gap-2 bg-blue-500/5 px-3 py-1.5 rounded-lg border border-blue-500/20"><Globe className="w-3 h-3" /> Intel Source</a>
                               ))}
                            </div>
                         )}
                      </div>
                   </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex items-center gap-4 text-[11px] font-black text-blue-500 uppercase tracking-widest animate-pulse">
                   <div className="flex gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce"></div>
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:0.2s]"></div>
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:0.4s]"></div>
                   </div>
                   Synthesizing Neural Weightages...
                </div>
              )}
              <div ref={chatEndRef} />
           </div>

           <div className="p-10 border-t border-slate-800 bg-slate-950/60">
              <div className="relative group/input">
                 <textarea 
                   value={chatInput}
                   onChange={(e) => setChatInput(e.target.value)}
                   onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendMessage())}
                   placeholder="Command Neural Core..." 
                   className="w-full bg-slate-900 border border-slate-800 rounded-[2.5rem] py-6 pl-10 pr-20 text-sm outline-none focus:border-blue-500/50 focus:ring-4 focus:ring-blue-500/5 transition-all resize-none max-h-40 min-h-[72px] font-medium"
                   rows={1}
                 />
                 <button onClick={sendMessage} className="absolute right-4 top-1/2 -translate-y-1/2 w-14 h-14 bg-blue-600 text-white rounded-[1.5rem] hover:bg-blue-500 transition-all shadow-xl shadow-blue-900/40 active:scale-90 flex items-center justify-center">
                    <Send className="w-6 h-6" />
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Global Aesthetics */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:80px_80px] opacity-[0.03]"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,_rgba(37,99,235,0.05)_0%,_transparent_70%)]"></div>
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500/50 to-transparent"></div>
      </div>
    </div>
  );
};

export default App;
