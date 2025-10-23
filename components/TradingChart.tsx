
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createChart, IChartApi, ISeriesApi, CandlestickData as LWCandlestickData, UTCTimestamp, LineStyle, PriceLineOptions, SeriesMarker, Time, IPriceLine, MouseEventParams } from 'lightweight-charts';
// Fix: Replace non-existent 'FibonacciRetracement' icon with 'Spline'.
import { Spline, X } from 'lucide-react';
import { FibonacciDrawing } from '../types';


const TradingChart: React.FC = () => {
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
    const [data, setData] = useState<LWCandlestickData[]>([]);
    
    const [isDrawingFib, setIsDrawingFib] = useState(false);
    const fibDrawingRef = useRef<{start?: {time: number, price: number}}>({});
    const [fibDrawings, setFibDrawings] = useState<FibonacciDrawing[]>([]);

    useEffect(() => {
        if (!chartContainerRef.current) return;

        const chart = createChart(chartContainerRef.current, {
            width: chartContainerRef.current.clientWidth,
            height: chartContainerRef.current.clientHeight,
            layout: { background: { color: '#111115' }, textColor: '#9B9B9B' },
            grid: { vertLines: { color: '#1C1C22' }, horzLines: { color: '#1C1C22' } },
            timeScale: { timeVisible: true, secondsVisible: false, borderColor: '#2C2C35' },
            rightPriceScale: { borderColor: '#2C2C35' },
            crosshair: { mode: 1 }
        });
        chartRef.current = chart;

        candleSeriesRef.current = chart.addCandlestickSeries({
            upColor: '#26a69a', downColor: '#ef5350', borderVisible: false,
            wickUpColor: '#26a69a', wickDownColor: '#ef5350',
        });
        
        const handleResize = () => chart.resize(chartContainerRef.current!.clientWidth, chartContainerRef.current!.clientHeight);
        window.addEventListener('resize', handleResize);

        // Fetch initial historical data
        fetch('https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1m&limit=100')
            .then(res => res.json())
            .then(apiData => {
                const initialData: LWCandlestickData[] = apiData.map((d: any) => ({
                    time: d[0] / 1000 as UTCTimestamp,
                    open: parseFloat(d[1]), high: parseFloat(d[2]),
                    low: parseFloat(d[3]), close: parseFloat(d[4])
                }));
                setData(initialData);
                candleSeriesRef.current?.setData(initialData);
            });
        
        // Setup WebSocket for live data
        const ws = new WebSocket('wss://stream.binance.com:9443/ws/btcusdt@kline_1m');
        ws.onmessage = (event) => {
            const message = JSON.parse(event.data);
            const kline = message.k;
            const newCandle: LWCandlestickData = {
                time: kline.t / 1000 as UTCTimestamp,
                open: parseFloat(kline.o), high: parseFloat(kline.h),
                low: parseFloat(kline.l), close: parseFloat(kline.c)
            };
            candleSeriesRef.current?.update(newCandle);
        };

        return () => {
            ws.close();
            window.removeEventListener('resize', handleResize);
            chart.remove();
        };
    }, []);

    const drawFib = useCallback((start: {time: number, price: number}, end: {time: number, price: number}) => {
        const series = candleSeriesRef.current;
        if (!series) return [];

        const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
        const minPrice = Math.min(start.price, end.price);
        const maxPrice = Math.max(start.price, end.price);
        const priceRange = maxPrice - minPrice;
        
        const fibColors = ['#F44336', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5', '#2196F3', '#03A9F4'];
        
        const lines: IPriceLine[] = [];
        levels.forEach((level, index) => {
             const price = start.price > end.price ? maxPrice - (priceRange * level) : minPrice + (priceRange * level);
             const line = series.createPriceLine({
                price: price,
                color: fibColors[index] || '#FFFFFF',
                lineWidth: 1,
                lineStyle: LineStyle.Solid,
                axisLabelVisible: true,
                title: `${(level * 100).toFixed(1)}%`,
            });
            lines.push(line);
        });
        return lines;
    }, []);
    
    useEffect(() => {
        const chart = chartRef.current;
        if (!chart || !isDrawingFib) return;

        const handleClick = (param: MouseEventParams) => {
             if (!param.point || !param.time) return;
             const price = candleSeriesRef.current!.coordinateToPrice(param.point.y)!;
             const time = param.time as number;

             if(!fibDrawingRef.current.start) {
                fibDrawingRef.current.start = { time, price };
             } else {
                const startPoint = fibDrawingRef.current.start;
                const endPoint = { time, price };
                const lines = drawFib(startPoint, endPoint);
                setFibDrawings(prev => [...prev, { id: Date.now(), start: startPoint, end: endPoint, lines }]);
                fibDrawingRef.current = {};
                setIsDrawingFib(false);
             }
        };

        chart.subscribeClick(handleClick);
        return () => chart.unsubscribeClick(handleClick);

    }, [isDrawingFib, drawFib]);
    
    const clearFibDrawings = () => {
        fibDrawings.forEach(drawing => {
            drawing.lines.forEach(line => candleSeriesRef.current?.removePriceLine(line));
        });
        setFibDrawings([]);
    }

    return (
      <div className="bg-gray-900 rounded-xl shadow-lg p-4 flex flex-col h-full">
        <div className="flex justify-between items-center mb-2 flex-wrap">
            <h3 className="font-semibold text-lg">BTC/USDT Live Chart (Binance Feed)</h3>
            <div className="flex items-center gap-2">
                 <div className="flex flex-wrap gap-1 bg-gray-800 p-1 rounded-full">
                    {['1m', '5m', '15m', '1H', '4H'].map(tf => (
                      <button key={tf} className="text-xs py-1 px-3 rounded-full transition focus:bg-blue-600 hover:bg-gray-700 focus:outline-none">{tf}</button>
                    ))}
                </div>
                 <div className="flex items-center gap-1 bg-gray-800 p-1 rounded-full">
                     <button onClick={() => setIsDrawingFib(true)} className={`p-1.5 rounded-full ${isDrawingFib ? 'bg-blue-600 text-white' : 'hover:bg-gray-700'}`} title="Draw Fibonacci Retracement">
                        <Spline className="w-4 h-4" />
                     </button>
                     <button onClick={clearFibDrawings} className="p-1.5 rounded-full hover:bg-gray-700" title="Clear Drawings">
                        <X className="w-4 h-4" />
                     </button>
                 </div>
            </div>
        </div>
        <div ref={chartContainerRef} className="w-full h-full flex-1 relative">
            {isDrawingFib && <div className="absolute top-2 left-2 bg-blue-600/80 text-white text-xs px-2 py-1 rounded-md z-10">Click start point for Fibonacci</div>}
        </div>
      </div>
    );
};

export default TradingChart;