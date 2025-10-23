
import React, { useState, useRef, useCallback } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Upload, Youtube, Send, CornerDownLeft, BrainCircuit } from 'lucide-react';
import { ChatMessage } from '../types';
import { fileToBase64 } from '../utils/media';
import TradingChart from './TradingChart';

const ChatMessageDisplay: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const isModel = message.role === 'model';
  return (
    <div className={`flex items-start gap-3 my-4 ${isModel ? '' : 'flex-row-reverse'}`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isModel ? 'bg-blue-600' : 'bg-gray-700'}`}>
        {isModel ? <BrainCircuit className="w-5 h-5 text-white" /> : <CornerDownLeft className="w-5 h-5 text-white" />}
      </div>
      <div className={`p-3 rounded-lg max-w-lg ${isModel ? 'bg-gray-800' : 'bg-blue-600 text-white'}`}>
        <p className="text-sm whitespace-pre-wrap">{message.parts[0].text}</p>
      </div>
    </div>
  );
};


const TradingCopilotTab: React.FC = () => {
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const base64Image = await fileToBase64(file);
      setImage(base64Image as string);
    }
  };

  const handleGenerate = useCallback(async () => {
    if (!prompt && !youtubeUrl) return;
    setIsLoading(true);

    let fullPrompt = prompt;
    if (youtubeUrl) {
      fullPrompt = `You are an expert trading analyst. Summarize the trading strategy from this video: ${youtubeUrl}. Then, answer this question based on it: ${prompt}`;
    }

    const newUserMessage: ChatMessage = { role: 'user', parts: [{ text: fullPrompt }] };
    setChatHistory(prev => [...prev, newUserMessage]);
    setPrompt('');
    setYoutubeUrl('');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      
      if (image) {
        // Image understanding
        const imagePart = {
          inlineData: {
            mimeType: 'image/jpeg',
            data: image.split(',')[1],
          },
        };
        const textPart = { text: fullPrompt };
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [imagePart, textPart] }
        });
        const modelResponse: ChatMessage = { role: 'model', parts: [{ text: response.text }] };
        setChatHistory(prev => [...prev, modelResponse]);
        setImage(null);
      } else {
        // Text-based chat
        const chat = ai.chats.create({
          model: 'gemini-2.5-pro',
          history: chatHistory
        });
        const result = await chat.sendMessage({ message: fullPrompt });
        const modelResponse: ChatMessage = { role: 'model', parts: [{ text: result.text }] };
        setChatHistory(prev => [...prev, modelResponse]);
      }
    } catch (error) {
      console.error("Error generating content:", error);
      const errorMessage: ChatMessage = { role: 'model', parts: [{ text: "Sorry, I encountered an error. Please try again." }] };
      setChatHistory(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [prompt, youtubeUrl, image, chatHistory]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
      <div className="lg:col-span-2 h-full">
        <TradingChart />
      </div>
      
      <div className="lg:col-span-1 flex flex-col gap-6 max-h-[calc(100vh-120px)]">
        {/* Chat Component */}
        <div className="flex-1 flex flex-col bg-gray-900 rounded-xl shadow-lg min-h-0">
            <div className="p-4 border-b border-gray-800">
                <h3 className="font-semibold flex items-center gap-2"><BrainCircuit className="w-5 h-5 text-blue-500"/>AI Co-Pilot Chat</h3>
            </div>
            <div className="flex-1 p-4 overflow-y-auto">
              {chatHistory.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center text-gray-500">
                  <p className="text-sm">Ask about market analysis, trading strategies, or upload a chart to discuss.</p>
                </div>
              ) : (
                chatHistory.map((msg, index) => <ChatMessageDisplay key={index} message={msg} />)
              )}
            </div>
            <div className="p-4 border-t border-gray-800">
              {image && (
                <div className="mb-2">
                  <img src={image} alt="uploaded chart" className="max-h-24 rounded-lg" />
                  <button onClick={() => setImage(null)} className="text-xs text-red-400 mt-1 hover:underline">Remove Image</button>
                </div>
              )}
              <div className="relative">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Ask a question..."
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 pr-20 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
                  rows={2}
                  onKeyDown={(e) => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleGenerate(); } }}
                />
                <button
                  onClick={handleGenerate}
                  disabled={isLoading}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-blue-600 rounded-full text-white hover:bg-blue-500 disabled:bg-gray-600 transition"
                >
                  {isLoading ? <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div> : <Send className="w-5 h-5" />}
                </button>
              </div>
            </div>
        </div>

        {/* Control Panels */}
        <div className="bg-gray-900 p-4 rounded-xl shadow-lg">
          <h3 className="font-semibold mb-3 flex items-center gap-2"><Upload className="w-5 h-5 text-blue-500"/>Analyze Chart</h3>
          <input type="file" accept="image/*" onChange={handleImageUpload} ref={fileInputRef} className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} className="w-full bg-gray-800 hover:bg-gray-700 text-sm py-2 px-4 rounded-lg transition">
            Upload Chart Screenshot
          </button>
        </div>
        <div className="bg-gray-900 p-4 rounded-xl shadow-lg">
          <h3 className="font-semibold mb-3 flex items-center gap-2"><Youtube className="w-5 h-5 text-red-500"/>Analyze Video Strategy</h3>
          <input
            type="text"
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            placeholder="Paste YouTube URL here"
            className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};

export default TradingCopilotTab;
