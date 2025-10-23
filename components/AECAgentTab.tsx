
import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, AlertTriangle, ShieldCheck, List, Activity, Target, TrendingUp, TrendingDown, Link, Link2Off, Clock } from 'lucide-react';
import { AgentState, Action } from '../types';

interface AECAgentTabProps {
    isBrokerConnected: boolean;
    agentState: AgentState;
    agentDispatch: React.Dispatch<Action>;
    currentPrice: number;
}

const StatCard: React.FC<{ title: string; value: string | number; color?: string; icon: React.ElementType }> = ({ title, value, color = 'text-gray-200', icon: Icon }) => (
    <div className="bg-gray-800 p-4 rounded-lg shadow-md flex items-center gap-4">
        <Icon className={`w-8 h-8 ${color}`} />
        <div>
            <p className="text-sm text-gray-400">{title}</p>
            <p className="text-xl font-bold">{value}</p>
        </div>
    </div>
);

const AECAgentTab: React.FC<AECAgentTabProps> = ({ isBrokerConnected, agentState, agentDispatch, currentPrice }) => {
    const logRef = useRef<HTMLDivElement>(null);
    const [countdown, setCountdown] = useState<string>('');

    useEffect(() => {
        if (logRef.current) logRef.current.scrollTop = 0;
    }, [agentState.tradeLog]);
    
    useEffect(() => {
        const timer = setInterval(() => {
            if (agentState.pauseEndTime && agentState.pauseEndTime > Date.now()) {
                const remaining = agentState.pauseEndTime - Date.now();
                if (remaining <= 0) {
                     agentDispatch({ type: 'END_PAUSE' });
                } else {
                    const h = Math.floor(remaining / (1000 * 60 * 60));
                    const m = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
                    const s = Math.floor((remaining % (1000 * 60)) / 1000);
                    setCountdown(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
                }
                return;
            }

            const now = new Date();
            const nowGmtMinus3 = new Date(now.getTime() - (3 * 60 * 60 * 1000));
            const hour = nowGmtMinus3.getUTCHours();
            
            let nextSessionStartHour: number;
            
            // Logic to find the start hour of the next session
            if (hour >= 21 || hour < 8) { // Asia session
                nextSessionStartHour = 8;
            } else if (hour >= 17) { // Closed period between NY and Asia
                nextSessionStartHour = 21;
            } else if (hour >= 14) { // New York session
                nextSessionStartHour = 17;
            } else { // London session (or closed before it)
                nextSessionStartHour = 14;
            }

            let nextSessionDate = new Date(nowGmtMinus3);
            if (hour >= nextSessionStartHour && !(hour >= 21 && nextSessionStartHour === 8)) {
                // If we are past the start time for today, aim for tomorrow
                 nextSessionDate.setUTCDate(nextSessionDate.getUTCDate() + 1);
            }
            nextSessionDate.setUTCHours(nextSessionStartHour, 0, 0, 0);

            const remaining = nextSessionDate.getTime() - nowGmtMinus3.getTime();
            const h = Math.floor(remaining / (1000 * 60 * 60));
            const m = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
            const s = Math.floor((remaining % (1000 * 60)) / 1000);
            setCountdown(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);

        }, 1000);
        return () => clearInterval(timer);
    }, [agentState.session, agentState.pauseEndTime, agentDispatch]);

    if (!isBrokerConnected) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center bg-gray-900 rounded-xl p-8">
                <Link2Off className="w-16 h-16 text-yellow-500 mb-4"/>
                <h2 className="text-2xl font-bold mb-2">Broker Disconnected</h2>
                <p className="text-gray-400 max-w-md">Please connect your broker API key in the settings menu to activate the AEC Agent and view your live portfolio.</p>
            </div>
        )
    }

    const livePnl = agentState.openPosition ? (currentPrice - agentState.openPosition.entryPrice) * agentState.openPosition.size * (agentState.openPosition.bias === 'BUY' ? 1 : -1) : 0;
    const winRate = agentState.operationsToday > 0 ? (agentState.winsToday / agentState.operationsToday * 100).toFixed(1) : '0.0';
    
    const sessionColor = agentState.session === 'London' || agentState.session === 'New York' ? 'bg-green-500' : agentState.session === 'Asia' ? 'bg-yellow-500' : 'bg-gray-500';
    const statusColor = agentState.isActive ? 'bg-green-500 animate-pulse' : agentState.status === 'Insufficient Funds' ? 'bg-yellow-500' : 'bg-red-500';

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
            <div className="lg:col-span-1 flex flex-col gap-6">
                <div className="bg-gray-900 p-4 rounded-xl shadow-lg">
                    <h3 className="font-semibold mb-3 text-lg">AEC v2.8 Control Panel</h3>
                    <div className="flex gap-4">
                        <button onClick={() => agentDispatch({ type: 'START_AGENT' })} disabled={agentState.isActive} className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 disabled:bg-gray-600 text-white font-bold py-2 px-4 rounded-lg transition"> <Play /> Start </button>
                        <button onClick={() => agentDispatch({ type: 'STOP_AGENT' })} disabled={!agentState.isActive} className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 disabled:bg-gray-600 text-white font-bold py-2 px-4 rounded-lg transition"> <Pause /> Stop </button>
                    </div>
                     <div className="mt-4 flex items-center gap-3 p-3 bg-gray-800 rounded-lg">
                         <div className={`w-4 h-4 rounded-full ${statusColor}`}></div>
                         <div>
                            <p className="text-sm text-gray-400">Status</p>
                            <p className="font-semibold">{agentState.status}</p>
                             {agentState.status === 'Paused (Hard Stop)' && (
                                <p className="text-xs text-yellow-400 font-mono">Resumes in: {countdown}</p>
                            )}
                         </div>
                    </div>
                </div>
                <div className="bg-gray-900 p-4 rounded-xl shadow-lg">
                    <h3 className="font-semibold mb-2">Portfolio Management</h3>
                     <label className="text-xs text-gray-400">Initial Capital</label>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-mono">$</span>
                      <input type="number" 
                          value={agentState.initialCapital}
                          onChange={(e) => agentDispatch({ type: 'SET_INITIAL_CAPITAL', amount: parseFloat(e.target.value)})}
                          className="w-full bg-gray-800 border-b-2 border-gray-700 focus:border-blue-500 outline-none p-1 text-lg font-mono"
                          disabled={agentState.isActive}
                      />
                    </div>
                </div>
                 <div className="bg-gray-900 p-4 rounded-xl shadow-lg space-y-3">
                    <h3 className="font-semibold">Session & Bias</h3>
                     <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-400 flex items-center gap-2"><Clock className="w-4 h-4"/> Current Session</span>
                        <span className={`font-bold px-2 py-0.5 rounded-full text-xs ${sessionColor} text-white`}>{agentState.session}</span>
                     </div>
                     <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-400">Next Session in</span>
                        <span className="font-mono">{countdown}</span>
                     </div>
                    {agentState.dailyBias ? (
                        <div className={`p-3 rounded-lg flex items-center gap-3 ${agentState.dailyBias === 'ONLY BUY' ? 'bg-green-900/50' : 'bg-red-900/50'}`}>
                           {agentState.dailyBias === 'ONLY BUY' ? <TrendingUp className="w-6 h-6 text-green-400"/> : <TrendingDown className="w-6 h-6 text-red-400"/>}
                           <div>
                               <p className="text-sm text-gray-400">Daily Bias</p>
                               <p className="font-bold text-lg">{agentState.dailyBias}</p>
                           </div>
                        </div>
                    ) : <p className="text-gray-500 text-sm pt-2">Awaiting macro analysis (Asia Session)...</p>}
                </div>
            </div>
            
            <div className="lg:col-span-2 flex flex-col gap-6">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <StatCard title="Live Balance" value={`$${agentState.liveBalance.toFixed(2)}`} icon={ShieldCheck} />
                    <StatCard title="Total Wins" value={agentState.winsToday} color="text-green-400" icon={TrendingUp}/>
                    <StatCard title="Total Losses" value={agentState.lossesToday} color="text-red-400" icon={TrendingDown}/>
                    <StatCard title="Win Rate" value={`${winRate}%`} color="text-blue-400" icon={Target} />
                    <StatCard title="Total Trades" value={agentState.operationsToday} icon={List} />
                    <StatCard title="P/L Today" value={`$${agentState.pnlToday.toFixed(2)}`} color={agentState.pnlToday >= 0 ? 'text-green-400' : 'text-red-400'} icon={Activity} />
                </div>
                
                 <div className="bg-gray-900 rounded-xl shadow-lg flex-1 flex flex-col min-h-0">
                     <h3 className="font-semibold p-4 border-b border-gray-800">Positions</h3>
                     <div className="p-4">
                        {!agentState.openPosition ? (
                            <p className="text-center text-gray-500 py-4">No open positions.</p>
                        ) : (
                            <div className="font-mono text-sm grid grid-cols-4 gap-2 items-center">
                                <span className={agentState.openPosition.bias === 'BUY' ? 'text-green-400' : 'text-red-400'}>{agentState.openPosition.bias} {agentState.openPosition.asset}</span>
                                <div><span className="text-gray-500">Entry </span>{agentState.openPosition.entryPrice.toFixed(2)}</div>
                                <div><span className="text-gray-500">Size </span>{agentState.openPosition.size.toFixed(4)}</div>
                                <div className={livePnl >= 0 ? 'text-green-400' : 'text-red-400'}><span className="text-gray-500">P/L </span>{livePnl.toFixed(2)}</div>
                            </div>
                        )}
                     </div>
                     <h3 className="font-semibold p-4 border-t border-b border-gray-800">Closed Trades Log</h3>
                     <div ref={logRef} className="flex-1 overflow-y-auto p-4 space-y-2">
                        {agentState.tradeLog.length === 0 && <p className="text-center text-gray-500 pt-10">No trades executed yet.</p>}
                        {agentState.tradeLog.map(trade => (
                            <div key={trade.id} className={`p-2 rounded-lg text-sm flex justify-between items-center font-mono ${trade.result === 'TP' ? 'bg-green-900/40' : 'bg-red-900/40'}`}>
                                <div><span className="text-gray-500 mr-2">{trade.timestamp}</span> <span className={trade.bias === 'BUY' ? 'text-green-400' : 'text-red-400'}>{trade.bias}</span> {trade.asset}</div>
                                <div className={trade.result === 'TP' ? 'text-green-400' : 'text-red-400'}>{trade.result === 'TP' ? `+${trade.pnl.toFixed(2)}` : `${trade.pnl.toFixed(2)}`}</div>
                            </div>
                        ))}
                     </div>
                </div>
            </div>
        </div>
    );
};

export default AECAgentTab;