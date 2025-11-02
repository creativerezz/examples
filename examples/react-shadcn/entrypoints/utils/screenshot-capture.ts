/**
 * Screenshot capture utilities for element and full page screenshots
 */

export interface ScreenshotOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export interface ElementBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  scrollX: number;
  scrollY: number;
  devicePixelRatio: number;
}

/**
 * Get element bounds relative to the viewport
 */
export const getElementBounds = (element: Element): ElementBounds => {
  const rect = element.getBoundingClientRect();
  return {
    x: rect.left,
    y: rect.top,
    width: rect.width,
    height: rect.height,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    devicePixelRatio: window.devicePixelRatio || 1,
  };
};

/**
 * Capture screenshot of a specific element
 */
export const captureElementScreenshot = async (
  element: Element,
  options: ScreenshotOptions = {}
): Promise<string | null> => {
  try {
    const bounds = getElementBounds(element);

    // Request screenshot from background script
    const response = await browser.runtime.sendMessage({
      type: "CAPTURE_ELEMENT_SCREENSHOT",
      payload: { bounds },
    });

    if (!response || !response.screenshot) {
      throw new Error("Failed to capture screenshot");
    }

    return response.screenshot;
  } catch (error) {
    console.error("Failed to capture element screenshot:", error);
    return null;
  }
};

/**
 * Download screenshot with filename
 */
export const downloadScreenshot = async (
  dataUrl: string,
  filename?: string
): Promise<void> => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const finalFilename = filename || `screenshot-${timestamp}.png`;

  await browser.runtime.sendMessage({
    type: "DOWNLOAD_SCREENSHOT",
    payload: {
      dataUrl,
      filename: finalFilename,
    },
  });
};

/**
 * Copy image to clipboard
 */
export const copyImageToClipboard = async (dataUrl: string): Promise<void> => {
  try {
    const response = await fetch(dataUrl);
    const blob = await response.blob();

    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": blob }),
    ]);
  } catch (error) {
    console.error("Failed to copy to clipboard:", error);
    throw error;
  }
};
