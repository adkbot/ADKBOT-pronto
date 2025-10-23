
import React, { useState, useCallback, useReducer, useEffect } from 'react';
import { Tab, AgentState, Action, DailyBias, Session, Trade, OpenPosition } from './types';
import TradingCopilotTab from './components/TradingCopilotTab';
import LiveConversationTab from './components/LiveConversationTab';
import MediaLabTab from './components/MediaLabTab';
import AECAgentTab from './components/AECAgentTab';
import { Bot, Mic, Film, Settings, Cpu, DollarSign } from 'lucide-react';
import SettingsModal from './components/SettingsModal';


const getInitialAgentState = (): AgentState => ({
    isActive: false,
    status: 'Idle',
    session: 'Closed',
    dailyBias: null,
    initialCapital: 10000,
    liveBalance: 10000,
    riskPerTradeValue: 600, // 6% of 10,000
    operationsToday: 0,
    winsToday: 0,
    lossesToday: 0,
    pnlToday: 0,
    tradeLog: [],
    openPosition: null,
    pauseEndTime: null,
});

const agentReducer = (state: AgentState, action: Action): AgentState => {
    switch (action.type) {
        case 'START_AGENT':
            if (state.liveBalance <= 0) {
                return { ...state, status: 'Insufficient Funds', isActive: false };
            }
            return { ...state, isActive: true, status: 'Analyzing Macro' };
        case 'STOP_AGENT':
             // Reset to initial state but keep capital settings
            return { ...getInitialAgentState(), initialCapital: state.initialCapital, liveBalance: state.liveBalance, riskPerTradeValue: state.liveBalance * 0.06 };
        case 'SET_INITIAL_CAPITAL':
            const capital = action.amount > 0 ? action.amount : 0;
            // Only update if agent is not active
            if (state.isActive) return state;
            return { ...getInitialAgentState(), initialCapital: capital, liveBalance: capital, riskPerTradeValue: capital * 0.06 };
        case 'SET_BIAS':
            return { ...state, dailyBias: action.bias, status: 'Monitoring' };
        case 'EXECUTE_TRADE': {
            if (state.openPosition || state.lossesToday >= 15 || !state.dailyBias) return state; 
            const bias = state.dailyBias === 'ONLY BUY' ? 'BUY' : 'SELL';
            const riskValue = state.riskPerTradeValue;
            if (state.liveBalance < riskValue) {
                return {...state, status: 'Insufficient Funds'}
            }
            const stopDistance = action.price * 0.005; // Simplified stop distance
            const stopLoss = bias === 'BUY' ? action.price - stopDistance : action.price + stopDistance;
            const takeProfit = bias === 'BUY' ? action.price + stopDistance * 3 : action.price - stopDistance * 3;
            const size = riskValue / stopDistance; 

            const newPosition: OpenPosition = { asset: 'BTC/USDT', bias, entryPrice: action.price, size, stopLoss, takeProfit };
            return { ...state, openPosition: newPosition, status: 'Executing' };
        }
        case 'CLOSE_TRADE': {
            const newBalance = state.liveBalance + action.pnl;
            const newLosses = action.result === 'SL' ? state.lossesToday + 1 : state.lossesToday;
            const newTrade: Trade = {
                id: state.tradeLog.length + 1,
                asset: state.openPosition!.asset,
                timestamp: new Date().toLocaleTimeString(),
                bias: state.openPosition!.bias,
                result: action.result,
                pnl: action.pnl,
            };
            const isHardStop = newLosses >= 15;

            return {
                ...state,
                liveBalance: newBalance,
                riskPerTradeValue: newBalance * 0.06,
                pnlToday: state.pnlToday + action.pnl,
                operationsToday: state.operationsToday + 1,
                winsToday: action.result === 'TP' ? state.winsToday + 1 : state.winsToday,
                lossesToday: newLosses,
                tradeLog: [newTrade, ...state.tradeLog],
                openPosition: null,
                status: isHardStop ? 'Paused (Hard Stop)' : 'Monitoring',
                pauseEndTime: isHardStop ? Date.now() + 12 * 60 * 60 * 1000 : state.pauseEndTime,
            };
        }
        case 'END_PAUSE':
            return { ...state, status: 'Idle', pauseEndTime: null }
        case 'UPDATE_SESSION':
            return { ...state, session: action.session };
        case 'RESET_DAILY_STATS':
            return {...state, operationsToday: 0, winsToday: 0, lossesToday: 0, pnlToday: 0, tradeLog: [], dailyBias: null, status: 'Analyzing Macro'}
        default:
            return state;
    }
};


const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.AEC_AGENT);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBrokerConnected, setIsBrokerConnected] = useState(false);
  
  const [agentState, agentDispatch] = useReducer(agentReducer, getInitialAgentState());
  const [currentPrice, setCurrentPrice] = useState<number>(0);

  useEffect(() => {
        const ws = new WebSocket('wss://stream.binance.com:9443/ws/btcusdt@trade');
        ws.onmessage = (event) => {
            const trade = JSON.parse(event.data);
            setCurrentPrice(parseFloat(trade.p));
        };
        return () => ws.close();
    }, []);

  useEffect(() => {
    if (!agentState.isActive || !isBrokerConnected || agentState.status === 'Paused (Hard Stop)') return;

    const timer = setInterval(() => {
        const hour = new Date(Date.now() - 3 * 60 * 60 * 1000).getUTCHours();
        
        let currentSession: Session = 'Closed';
        if (hour >= 21 || hour < 8) currentSession = 'Asia';
        if (hour >= 8 && hour < 14) currentSession = 'London';
        if (hour >= 14 && hour < 17) currentSession = 'New York';
        
        if (currentSession !== agentState.session) {
            agentDispatch({type: 'UPDATE_SESSION', session: currentSession});
            if(currentSession === 'Asia' && agentState.status !== 'Analyzing Macro') {
                agentDispatch({ type: 'RESET_DAILY_STATS' });
            }
        }

        if (agentState.status === 'Analyzing Macro' && currentSession === 'Asia') {
             setTimeout(() => {
                const bias: DailyBias = Math.random() > 0.5 ? 'ONLY BUY' : 'ONLY SELL';
                agentDispatch({ type: 'SET_BIAS', bias });
            }, 1500);
        }

        if (agentState.openPosition) {
            const { takeProfit, stopLoss, bias, entryPrice, size } = agentState.openPosition;
            const pnlOnSL = (stopLoss - entryPrice) * size * (bias === 'BUY' ? 1 : -1);
            const pnlOnTP = (takeProfit - entryPrice) * size * (bias === 'BUY' ? 1 : -1);
            
            if (bias === 'BUY' && currentPrice >= takeProfit) agentDispatch({ type: 'CLOSE_TRADE', result: 'TP', pnl: pnlOnTP });
            else if (bias === 'BUY' && currentPrice <= stopLoss) agentDispatch({ type: 'CLOSE_TRADE', result: 'SL', pnl: pnlOnSL });
            else if (bias === 'SELL' && currentPrice <= takeProfit) agentDispatch({ type: 'CLOSE_TRADE', result: 'TP', pnl: pnlOnTP });
            else if (bias === 'SELL' && currentPrice >= stopLoss) agentDispatch({ type: 'CLOSE_TRADE', result: 'SL', pnl: pnlOnSL });
        } else if (['London', 'New York'].includes(currentSession) && agentState.status === 'Monitoring') {
             if (Math.random() < 0.05) { // 5% chance to find setup
                agentDispatch({ type: 'EXECUTE_TRADE', price: currentPrice });
            }
        }
    }, 2000);

    return () => clearInterval(timer);
  }, [agentState.isActive, agentState.status, agentState.session, agentState.openPosition, currentPrice, isBrokerConnected]);


  const handleConnectBroker = () => {
    setIsBrokerConnected(true);
    setTimeout(() => setIsSettingsOpen(false), 500);
  };

  const renderTabContent = useCallback(() => {
    switch (activeTab) {
      case Tab.COPILOT:
        return <TradingCopilotTab />;
      case Tab.LIVE:
        return <LiveConversationTab />;
      case Tab.MEDIA_LAB:
        return <MediaLabTab />;
      case Tab.AEC_AGENT:
        return <AECAgentTab isBrokerConnected={isBrokerConnected} agentState={agentState} agentDispatch={agentDispatch} currentPrice={currentPrice} />;
      default:
        return null;
    }
  }, [activeTab, isBrokerConnected, agentState, currentPrice]);

  const TabButton = ({ tab, icon: Icon }: { tab: Tab; icon: React.ElementType }) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
        activeTab === tab
          ? 'bg-blue-600 text-white shadow-md'
          : 'text-gray-400 hover:bg-gray-800 hover:text-white'
      }`}
    >
      <Icon className="w-5 h-5" />
      <span className="hidden sm:inline">{tab}</span>
    </button>
  );

  return (
    <div className="flex flex-col h-screen bg-gray-950 font-sans">
      <header className="flex justify-between items-center p-4 border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
             <Bot className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">AI Co-Pilot Dashboard</h1>
        </div>
        <div className="flex items-center gap-2">
           {isBrokerConnected && (
            <div className="hidden lg:flex items-center gap-2 bg-gray-800 px-3 py-1.5 rounded-lg text-sm">
              <DollarSign className="w-4 h-4 text-green-400"/>
              <span className="text-gray-400">Live Balance:</span>
              <span className="font-bold text-white font-mono">${agentState.liveBalance.toFixed(2)}</span>
            </div>
          )}
           <TabButton tab={Tab.COPILOT} icon={Bot} />
           <TabButton tab={Tab.LIVE} icon={Mic} />
           <TabButton tab={Tab.MEDIA_LAB} icon={Film} />
           <TabButton tab={Tab.AEC_AGENT} icon={Cpu} />
           <button 
             onClick={() => setIsSettingsOpen(true)}
             className="p-2 text-gray-400 hover:bg-gray-800 hover:text-white rounded-lg transition-all duration-200"
             aria-label="Settings"
           >
             <Settings className="w-5 h-5" />
           </button>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        {renderTabContent()}
      </main>
      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)} 
        onConnect={handleConnectBroker}
        isConnected={isBrokerConnected}
      />
    </div>
  );
};

export default App;