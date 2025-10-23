
import React, { useState } from 'react';
import { X, CheckCircle, XCircle } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnect: () => void;
  isConnected: boolean;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, onConnect, isConnected }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-gray-900 rounded-xl shadow-2xl w-full max-w-md border border-gray-800" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold">Settings & Connections</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-800">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>
        <div className="p-6 space-y-6">
          <div>
            <label htmlFor="gemini-key" className="block text-sm font-medium text-gray-400 mb-1">Gemini API Key</label>
            <input
              type="password"
              id="gemini-key"
              disabled
              value="**************"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-sm text-gray-500 cursor-not-allowed"
            />
            <p className="text-xs text-gray-500 mt-1">Your Gemini API key is securely managed via environment variables.</p>
          </div>
          <div>
            <div className="flex justify-between items-center mb-1">
                <label htmlFor="broker-key" className="block text-sm font-medium text-gray-400">Broker API Key</label>
                {isConnected ? (
                    <span className="text-xs flex items-center gap-1 text-green-400"><CheckCircle className="w-3 h-3"/> Connected</span>
                ) : (
                    <span className="text-xs flex items-center gap-1 text-yellow-400"><XCircle className="w-3 h-3"/> Not Connected</span>
                )}
            </div>
            <input
              type="text"
              id="broker-key"
              placeholder="Enter your broker API key (e.g., Binance)"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="broker-secret" className="block text-sm font-medium text-gray-400 mb-1">Broker API Secret</label>
            <input
              type="password"
              id="broker-secret"
              placeholder="Enter your broker API secret"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>
        </div>
        <div className="p-4 bg-gray-950/50 border-t border-gray-800 rounded-b-xl flex justify-end items-center gap-4">
           <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-700 text-white rounded-lg text-sm font-semibold hover:bg-gray-600 transition"
          >
            Close
          </button>
          <button
            onClick={onConnect}
            disabled={isConnected}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-500 transition disabled:bg-gray-500 disabled:cursor-not-allowed"
          >
            {isConnected ? 'Connected' : 'Connect Broker'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;