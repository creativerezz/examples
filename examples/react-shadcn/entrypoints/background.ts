interface Screenshot {
  id: string;
  dataUrl: string;
  timestamp: number;
  url: string;
  title: string;
}

interface CapturedElement {
  id: string;
  htmlSnippet: string;
  componentStack?: string[];
  screenshot?: string;
  selector: string;
  timestamp: number;
  url: string;
  title: string;
  tagName: string;
  className: string;
  type: "element"; // Distinguish from screenshots
}

interface ElementBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  scrollX: number;
  scrollY: number;
  devicePixelRatio: number;
}

const MAX_HISTORY = 50;
let screenshotCache: { screenshot: string; timestamp: number } | null = null;
const CACHE_DURATION = 1000;

export default defineBackground(() => {
  // Listen for messages from content script or popup
  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "CAPTURE_TAB") {
      const forceCapture = message.payload?.forceCapture || false;
      const now = Date.now();

      // Use cache if available and not forcing
      if (
        !forceCapture &&
        screenshotCache &&
        now - screenshotCache.timestamp < CACHE_DURATION
      ) {
        sendResponse(screenshotCache.screenshot);
        return false;
      }

      // Capture the visible area of the current tab
      browser.tabs
        .query({ active: true, currentWindow: true })
        .then((tabs) => {
          const activeTab = tabs[0];
          if (activeTab?.id) {
            return browser.tabs.captureVisibleTab(activeTab.windowId, {
              format: "png",
            });
          }
          throw new Error("No active tab");
        })
        .then((dataUrl) => {
          // Update cache
          screenshotCache = { screenshot: dataUrl, timestamp: Date.now() };
          sendResponse(dataUrl);
        })
        .catch((error) => {
          console.error("Screenshot capture failed:", error);
          sendResponse(null);
        });

      return true;
    }

    if (message.type === "CAPTURE_ELEMENT_SCREENSHOT") {
      const bounds = message.payload.bounds as ElementBounds;

      // Capture full viewport
      browser.tabs
        .query({ active: true, currentWindow: true })
        .then((tabs) => {
          const activeTab = tabs[0];
          if (activeTab?.id) {
            return browser.tabs.captureVisibleTab(activeTab.windowId, {
              format: "png",
            });
          }
          throw new Error("No active tab");
        })
        .then((dataUrl) => {
          // Crop to element bounds
          return cropImage(dataUrl, bounds);
        })
        .then((croppedDataUrl) => {
          sendResponse({ screenshot: croppedDataUrl });
        })
        .catch((error) => {
          console.error("Element screenshot failed:", error);
          sendResponse({ error: error.message });
        });

      return true;
    }

    if (message.type === "DOWNLOAD_SCREENSHOT") {
      const { dataUrl, filename } = message.payload as {
        dataUrl: string;
        filename: string;
      };

      browser.downloads
        .download({
          url: dataUrl,
          filename: filename,
          saveAs: false,
        })
        .then(() => {
          sendResponse({ success: true });
        })
        .catch((error) => {
          console.error("Download failed:", error);
          sendResponse({ success: false, error: error.message });
        });

      return true;
    }

    if (message.type === "SAVE_SCREENSHOT") {
      const { dataUrl, url, title } = message.payload as {
        dataUrl: string;
        url: string;
        title: string;
      };

      browser.storage.local
        .get("screenshots")
        .then((result) => {
          const screenshots: Screenshot[] = result.screenshots || [];
          const newScreenshot: Screenshot = {
            id: Date.now().toString(),
            dataUrl,
            timestamp: Date.now(),
            url,
            title,
          };

          screenshots.unshift(newScreenshot);

          if (screenshots.length > MAX_HISTORY) {
            screenshots.splice(MAX_HISTORY);
          }

          return browser.storage.local.set({ screenshots });
        })
        .then(() => {
          sendResponse({ success: true });
        })
        .catch((error) => {
          console.error("Failed to save screenshot:", error);
          sendResponse({ success: false, error: error.message });
        });

      return true;
    }

    if (message.type === "GET_SCREENSHOTS") {
      browser.storage.local
        .get("screenshots")
        .then((result) => {
          sendResponse({ screenshots: result.screenshots || [] });
        })
        .catch((error) => {
          console.error("Failed to get screenshots:", error);
          sendResponse({ screenshots: [] });
        });

      return true;
    }

    if (message.type === "DELETE_SCREENSHOT") {
      const id = message.payload as string;

      browser.storage.local
        .get("screenshots")
        .then((result) => {
          const screenshots: Screenshot[] = result.screenshots || [];
          const filtered = screenshots.filter((s) => s.id !== id);
          return browser.storage.local.set({ screenshots: filtered });
        })
        .then(() => {
          sendResponse({ success: true });
        })
        .catch((error) => {
          console.error("Failed to delete screenshot:", error);
          sendResponse({ success: false, error: error.message });
        });

      return true;
    }

    if (message.type === "CLEAR_SCREENSHOTS") {
      browser.storage.local
        .set({ screenshots: [] })
        .then(() => {
          sendResponse({ success: true });
        })
        .catch((error) => {
          console.error("Failed to clear screenshots:", error);
          sendResponse({ success: false, error: error.message });
        });

      return true;
    }

    if (message.type === "SAVE_ELEMENT") {
      const element = message.payload as CapturedElement;
      element.type = "element"; // Mark as element capture

      browser.storage.local
        .get("screenshots")
        .then((result) => {
          const items = result.screenshots || [];
          // Mix elements and screenshots in the same array
          items.unshift(element);

          if (items.length > MAX_HISTORY) {
            items.splice(MAX_HISTORY);
          }

          return browser.storage.local.set({ screenshots: items });
        })
        .then(() => {
          sendResponse({ success: true });
        })
        .catch((error) => {
          console.error("Failed to save element:", error);
          sendResponse({ success: false, error: error.message });
        });

      return true;
    }

    if (message.type === "SHOW_NOTIFICATION") {
      const { title, message: notificationMessage } = message.payload as {
        title: string;
        message: string;
      };

      browser.notifications
        .create({
          type: "basic",
          iconUrl: "/icon/128.png",
          title: title,
          message: notificationMessage,
        })
        .then(() => {
          sendResponse({ success: true });
        })
        .catch((error) => {
          console.error("Notification failed:", error);
          sendResponse({ success: false, error: error.message });
        });

      return true;
    }

    return false;
  });
});

/**
 * Crop image to element bounds
 */
function cropImage(
  dataUrl: string,
  bounds: ElementBounds
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          reject(new Error("Failed to get canvas context"));
          return;
        }

        // Account for device pixel ratio
        const dpr = bounds.devicePixelRatio;
        const cropX = bounds.x * dpr;
        const cropY = bounds.y * dpr;
        const cropWidth = bounds.width * dpr;
        const cropHeight = bounds.height * dpr;

        canvas.width = cropWidth;
        canvas.height = cropHeight;

        ctx.drawImage(
          img,
          cropX,
          cropY,
          cropWidth,
          cropHeight,
          0,
          0,
          cropWidth,
          cropHeight
        );

        resolve(canvas.toDataURL("image/png", 0.95));
      } catch (error) {
        reject(error);
      }
    };

    img.onerror = () => {
      reject(new Error("Failed to load image"));
    };

    img.src = dataUrl;
  });
}
