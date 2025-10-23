
export const fileToBase64 = (file: File): Promise<string | ArrayBuffer | null> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });
};

export const extractFramesFromVideo = (videoFile: File, maxFrames: number): Promise<string[]> => {
    return new Promise((resolve, reject) => {
        const video = document.createElement('video');
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        const frames: string[] = [];
        
        video.preload = 'metadata';
        video.src = URL.createObjectURL(videoFile);
        
        video.onloadedmetadata = () => {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const duration = video.duration;
            const interval = duration / maxFrames;
            let currentTime = 0;
            let framesExtracted = 0;

            const captureFrame = () => {
                if (!context) {
                    reject(new Error("Could not get canvas context"));
                    return;
                }
                context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
                frames.push(canvas.toDataURL('image/jpeg'));
                framesExtracted++;

                if (framesExtracted >= maxFrames) {
                    URL.revokeObjectURL(video.src);
                    resolve(frames);
                } else {
                    currentTime += interval;
                    video.currentTime = currentTime;
                }
            };
            
            video.onseeked = captureFrame;
            video.currentTime = currentTime;
        };

        video.onerror = (e) => {
            reject(new Error(`Error loading video: ${e}`));
            URL.revokeObjectURL(video.src);
        };
    });
};
