export enum Tab {
  COPILOT = 'Co-Pilot',
  LIVE = 'Live Conversation',
  MEDIA_LAB = 'Media Lab',
  AEC_AGENT = 'AEC Agent',
}

export interface ChatMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export interface Trade {
  id: number;
  asset: string;
  timestamp: string;
  bias: 'BUY' | 'SELL';
  result: 'TP' | 'SL';
  pnl: number;
}

export interface CandlestickData {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
}

export interface OpenPosition {
  asset: string;
  bias: 'BUY' | 'SELL';
  entryPrice: number;
  size: number; // in asset quantity
  stopLoss: number;
  takeProfit: number;
}

export interface FibonacciDrawing {
  id: number;
  start: { time: number, price: number };
  end: { time: number, price: number };
  lines: any[]; // Store line objects from the charting library
}

// Agent-specific types, centralized for global state management
export type AgentStatus = 'Idle' | 'Analyzing Macro' | 'Monitoring' | 'Executing' | 'Paused (Hard Stop)' | 'Daily Target Reached' | 'Disconnected' | 'Insufficient Funds';
export type Session = 'Asia' | 'London' | 'New York' | 'Closed';
export type DailyBias = 'ONLY BUY' | 'ONLY SELL';

export interface AgentState {
    isActive: boolean;
    status: AgentStatus;
    session: Session;
    dailyBias: DailyBias | null;
    initialCapital: number;
    liveBalance: number;
    riskPerTradeValue: number;
    operationsToday: number;
    winsToday: number;
    lossesToday: number;
    pnlToday: number;
    tradeLog: Trade[];
    openPosition: OpenPosition | null;
    pauseEndTime: number | null;
}

export type Action =
    | { type: 'START_AGENT' }
    | { type: 'STOP_AGENT' }
    | { type: 'SET_INITIAL_CAPITAL'; amount: number }
    | { type: 'SET_BIAS'; bias: DailyBias }
    | { type: 'EXECUTE_TRADE'; price: number }
    | { type: 'CLOSE_TRADE'; result: 'TP' | 'SL'; pnl: number }
    | { type: 'HIT_HARD_STOP' }
    | { type: 'END_PAUSE' }
    | { type: 'UPDATE_SESSION'; session: Session }
    | { type: 'RESET_DAILY_STATS' };


// FIX: Removed a conflicting global declaration for 'window.aistudio'
// that was causing build errors. The correct type definitions are
// expected to be provided globally by a dependency.