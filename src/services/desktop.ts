// Type definitions for the Electron bridge
declare global {
  interface Window {
    electronAPI?: {
      openFileDialog: () => Promise<string[] | null>;
      saveFileDialog: (options: { defaultPath?: string }) => Promise<string | null>;
      saveBuffer: (filePath: string, buffer: ArrayBuffer) => Promise<{ success: boolean; error?: string }>;
      onExportProgress: (callback: (progress: number) => void) => void;
    };
  }
}

/**
 * Checks if the application is running inside the Electron desktop environment.
 */
export const isDesktopApp = (): boolean => {
  return typeof window !== 'undefined' && window.electronAPI !== undefined;
};

/**
 * Desktop-specific APIs that bypass browser limitations.
 * These will only work when running via Electron.
 */
export const desktopAPI = {
  /**
   * Opens a native OS file dialog to select media files.
   * Returns an array of absolute file paths.
   */
  openFile: async (): Promise<string[] | null> => {
    if (isDesktopApp()) {
      return await window.electronAPI!.openFileDialog();
    }
    console.warn("desktopAPI.openFile is only available in the desktop app.");
    return null;
  },

  /**
   * Opens a native OS save dialog to choose where to export the video.
   * Returns the selected absolute file path.
   */
  saveFile: async (defaultPath: string = 'chromaedit-export.webm'): Promise<string | null> => {
    if (isDesktopApp()) {
      return await window.electronAPI!.saveFileDialog({ defaultPath });
    }
    console.warn("desktopAPI.saveFile is only available in the desktop app.");
    return null;
  },

  /**
   * Saves a raw ArrayBuffer directly to the local file system.
   * This bypasses the browser's memory limits for large video exports.
   */
  saveBuffer: async (filePath: string, buffer: ArrayBuffer): Promise<boolean> => {
    if (isDesktopApp()) {
      const result = await window.electronAPI!.saveBuffer(filePath, buffer);
      if (!result.success) {
        console.error("Failed to save buffer:", result.error);
      }
      return result.success;
    }
    console.warn("desktopAPI.saveBuffer is only available in the desktop app.");
    return false;
  }
};
