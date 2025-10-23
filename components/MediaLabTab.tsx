import React, { useState, useRef, useCallback } from 'react';
import { GoogleGenAI, Operation } from '@google/genai';
import { Sparkles, Clapperboard, FileVideo, Upload, Film, Wand2 } from 'lucide-react';
import { fileToBase64, extractFramesFromVideo } from '../utils/media';

const VideoGeneration: React.FC = () => {
    const [image, setImage] = useState<string | null>(null);
    const [prompt, setPrompt] = useState('');
    const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [apiKeySelected, setApiKeySelected] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const checkApiKey = useCallback(async () => {
        if (window.aistudio) {
            const hasKey = await window.aistudio.hasSelectedApiKey();
            setApiKeySelected(hasKey);
            return hasKey;
        }
        return false;
    }, []);

    useState(() => {
        checkApiKey();
    });

    const handleSelectKey = async () => {
        if (window.aistudio) {
            await window.aistudio.openSelectKey();
            // Assume success after opening dialog to avoid race conditions
            setApiKeySelected(true);
        }
    };
    
    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const base64Image = await fileToBase64(file);
            setImage(base64Image as string);
            setGeneratedVideoUrl(null);
            setError(null);
        }
    };

    const handleGenerate = async () => {
        if (!image || !prompt) {
            setError('Please upload an image and provide a prompt.');
            return;
        }
        
        if (!await checkApiKey()) {
            setError('Please select an API key to generate videos.');
            return;
        }

        setIsLoading(true);
        setGeneratedVideoUrl(null);
        setError(null);
        const loadingMessages = [
            "Warming up the digital director's chair...",
            "Casting pixels for their big role...",
            "Rendering the opening scene...",
            "Applying special effects and CGI...",
            "Finalizing the soundtrack and color grading..."
        ];
        let messageIndex = 0;
        setLoadingMessage(loadingMessages[messageIndex]);
        const interval = setInterval(() => {
            messageIndex = (messageIndex + 1) % loadingMessages.length;
            setLoadingMessage(loadingMessages[messageIndex]);
        }, 5000);

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
            let operation: Operation = await ai.models.generateVideos({
                model: 'veo-3.1-fast-generate-preview',
                prompt: prompt,
                image: {
                    imageBytes: image.split(',')[1],
                    mimeType: 'image/jpeg'
                },
                config: {
                    numberOfVideos: 1,
                    resolution: '720p',
                    aspectRatio: aspectRatio
                }
            });

            while (!operation.done) {
                await new Promise(resolve => setTimeout(resolve, 10000));
                operation = await ai.operations.getVideosOperation({ operation: operation });
            }

            const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
            if (downloadLink) {
                const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
                const blob = await response.blob();
                setGeneratedVideoUrl(URL.createObjectURL(blob));
            } else {
                throw new Error("Video generation completed but no download link was found.");
            }

        } catch (err: any) {
            console.error("Video generation error:", err);
            let errorMessage = "An unknown error occurred during video generation.";
            if (err.message && err.message.includes("Requested entity was not found")) {
                errorMessage = "API Key not found or invalid. Please re-select your API key.";
                setApiKeySelected(false); // Reset key state
            } else if (err.message) {
                errorMessage = `Error: ${err.message}`;
            }
            setError(errorMessage);
        } finally {
            setIsLoading(false);
            clearInterval(interval);
            setLoadingMessage('');
        }
    };

    return (
        <div className="space-y-6">
            {!apiKeySelected && (
                <div className="bg-yellow-900/50 border border-yellow-700 text-yellow-200 p-4 rounded-lg flex items-center justify-between">
                    <div>
                        <p className="font-bold">API Key Required for Video Generation</p>
                        <p className="text-sm">VEO requires you to select a project with billing enabled. <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Learn more about billing</a>.</p>
                    </div>
                    <button onClick={handleSelectKey} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-blue-500 transition whitespace-nowrap">
                        Select API Key
                    </button>
                </div>
            )}
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                    <input type="file" accept="image/*" onChange={handleImageUpload} ref={fileInputRef} className="hidden" />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full bg-gray-800 p-6 border-2 border-dashed border-gray-600 rounded-lg flex flex-col items-center justify-center hover:border-blue-500 transition"
                    >
                        <Upload className="w-8 h-8 text-gray-400 mb-2"/>
                        <span className="font-semibold">{image ? 'Change Image' : 'Upload Starting Image'}</span>
                        <span className="text-xs text-gray-500">Click here to select a file</span>
                    </button>
                    {image && <img src={image} alt="Preview" className="w-full rounded-lg object-contain max-h-48" />}
                </div>
                <div className="space-y-4">
                    <textarea
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="Describe the video you want to create..."
                        className="w-full h-32 bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
                    />
                    <div>
                        <label className="text-sm font-medium text-gray-400 block mb-2">Aspect Ratio</label>
                        <div className="flex gap-2">
                           <button onClick={() => setAspectRatio('16:9')} className={`py-2 px-4 rounded-lg text-sm ${aspectRatio === '16:9' ? 'bg-blue-600' : 'bg-gray-800'}`}>16:9 (Landscape)</button>
                           <button onClick={() => setAspectRatio('9:16')} className={`py-2 px-4 rounded-lg text-sm ${aspectRatio === '9:16' ? 'bg-blue-600' : 'bg-gray-800'}`}>9:16 (Portrait)</button>
                        </div>
                    </div>
                </div>
            </div>
            <button
                onClick={handleGenerate}
                disabled={isLoading || !apiKeySelected}
                className="w-full bg-blue-600 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-500 transition disabled:bg-gray-600"
            >
                <Wand2 />
                {isLoading ? 'Generating Video...' : 'Generate Video'}
            </button>
            {isLoading && <p className="text-center text-blue-300 animate-pulse">{loadingMessage}</p>}
            {error && <p className="text-center text-red-400">{error}</p>}
            {generatedVideoUrl && (
                <div className="mt-6">
                    <h3 className="text-lg font-semibold mb-2">Generated Video:</h3>
                    <video src={generatedVideoUrl} controls autoPlay loop className="w-full rounded-lg" />
                </div>
            )}
        </div>
    );
};

const VideoAnalysis: React.FC = () => {
    const [video, setVideo] = useState<File | null>(null);
    const [prompt, setPrompt] = useState('Describe this video in detail. What are the key objects and actions?');
    const [isLoading, setIsLoading] = useState(false);
    const [analysis, setAnalysis] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setVideo(file);
            setAnalysis(null);
            setError(null);
        }
    };

    const handleAnalyze = async () => {
        if (!video) {
            setError('Please upload a video to analyze.');
            return;
        }
        setIsLoading(true);
        setAnalysis(null);
        setError(null);

        try {
            const frames = await extractFramesFromVideo(video, 15);
            const imageParts = frames.map(frame => ({
                inlineData: {
                    mimeType: 'image/jpeg',
                    data: frame.split(',')[1],
                }
            }));

            const contents = { parts: [{text: prompt}, ...imageParts] };

            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-pro',
                contents: contents
            });
            
            setAnalysis(response.text);

        } catch (err: any) {
            console.error("Video analysis error:", err);
            setError(`Error during analysis: ${err.message}`);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <input type="file" accept="video/*" onChange={handleVideoUpload} ref={fileInputRef} className="hidden" />
            <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full bg-gray-800 p-6 border-2 border-dashed border-gray-600 rounded-lg flex flex-col items-center justify-center hover:border-blue-500 transition"
            >
                <FileVideo className="w-8 h-8 text-gray-400 mb-2"/>
                <span className="font-semibold">{video ? 'Change Video' : 'Upload Video'}</span>
                <span className="text-xs text-gray-500">{video ? video.name : 'Click here to select a file'}</span>
            </button>
            <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="What do you want to know about the video?"
                className="w-full h-24 bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
            />
            <button
                onClick={handleAnalyze}
                disabled={isLoading}
                className="w-full bg-blue-600 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-500 transition disabled:bg-gray-600"
            >
                <Sparkles />
                {isLoading ? 'Analyzing Video...' : 'Analyze Video'}
            </button>
            {isLoading && <p className="text-center text-blue-300 animate-pulse">Extracting frames and analyzing...</p>}
            {error && <p className="text-center text-red-400">{error}</p>}
            {analysis && (
                <div className="mt-6 bg-gray-800 p-4 rounded-lg">
                    <h3 className="text-lg font-semibold mb-2">Analysis Result:</h3>
                    <p className="text-sm text-gray-300 whitespace-pre-wrap">{analysis}</p>
                </div>
            )}
        </div>
    );
};

const MediaLabTab: React.FC = () => {
    const [activeSubTab, setActiveSubTab] = useState<'generate' | 'analyze'>('generate');

    return (
        <div className="max-w-4xl mx-auto">
            <div className="flex justify-center mb-6 border-b border-gray-800">
                <button
                    onClick={() => setActiveSubTab('generate')}
                    className={`px-6 py-3 font-medium text-sm transition ${activeSubTab === 'generate' ? 'text-white border-b-2 border-blue-500' : 'text-gray-400'}`}
                >
                    <div className="flex items-center gap-2"><Clapperboard className="w-5 h-5" /> Generate Video (VEO)</div>
                </button>
                <button
                    onClick={() => setActiveSubTab('analyze')}
                    className={`px-6 py-3 font-medium text-sm transition ${activeSubTab === 'analyze' ? 'text-white border-b-2 border-blue-500' : 'text-gray-400'}`}
                >
                    <div className="flex items-center gap-2"><Film className="w-5 h-5" /> Analyze Video</div>
                </button>
            </div>
            <div className="bg-gray-900 rounded-xl shadow-lg p-6">
                {activeSubTab === 'generate' ? <VideoGeneration /> : <VideoAnalysis />}
            </div>
        </div>
    );
};

export default MediaLabTab;