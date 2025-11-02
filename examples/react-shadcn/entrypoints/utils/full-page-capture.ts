/**
 * Full page screenshot capture with viewport stitching
 */

interface PageMetrics {
  width: number;
  height: number;
  deviceScaleFactor: number;
  scrollWidth: number;
  scrollHeight: number;
}

/**
 * Get page dimensions and metrics
 */
const getPageMetrics = (): PageMetrics => {
  const body = document.body;
  const html = document.documentElement;

  const width = Math.max(
    body.scrollWidth,
    body.offsetWidth,
    html.clientWidth,
    html.scrollWidth,
    html.offsetWidth
  );

  const height = Math.max(
    body.scrollHeight,
    body.offsetHeight,
    html.clientHeight,
    html.scrollHeight,
    html.offsetHeight
  );

  return {
    width,
    height,
    deviceScaleFactor: window.devicePixelRatio || 1,
    scrollWidth: window.innerWidth,
    scrollHeight: window.innerHeight,
  };
};

/**
 * Capture full page screenshot by stitching viewport captures
 */
export const captureFullPage = async (): Promise<string> => {
  const metrics = getPageMetrics();
  const originalScrollX = window.scrollX;
  const originalScrollY = window.scrollY;

  try {
    // Calculate how many screenshots we need
    const viewportWidth = metrics.scrollWidth;
    const viewportHeight = metrics.scrollHeight;
    const cols = Math.ceil(metrics.width / viewportWidth);
    const rows = Math.ceil(metrics.height / viewportHeight);

    console.log("[full-page] Page metrics:", metrics);
    console.log("[full-page] Grid:", { cols, rows, total: cols * rows });

    // Create canvas to stitch screenshots
    const canvas = document.createElement("canvas");
    canvas.width = metrics.width;
    canvas.height = metrics.height;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      throw new Error("Failed to get canvas context");
    }

    // Fill with white background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let captureCount = 0;
    const totalCaptures = cols * rows;

    // Capture each viewport section
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const scrollX = col * viewportWidth;
        const scrollY = row * viewportHeight;

        console.log(
          `[full-page] Capturing tile ${captureCount + 1}/${totalCaptures}`
        );

        // Scroll to position
        window.scrollTo(scrollX, scrollY);

        // Wait for content to render
        await new Promise((resolve) => setTimeout(resolve, 300));

        // Wait between captures to avoid rate limiting
        if (captureCount > 0) {
          await new Promise((resolve) => setTimeout(resolve, 1100));
        }

        // Capture this viewport
        const response = await browser.runtime.sendMessage({
          type: "CAPTURE_TAB",
          payload: { forceCapture: true },
        });

        if (!response) {
          throw new Error(`Failed to capture tile ${captureCount + 1}`);
        }

        // Draw screenshot onto canvas
        await new Promise<void>((resolve, reject) => {
          const img = new Image();

          img.onload = () => {
            try {
              const actualWidth = Math.min(
                viewportWidth,
                metrics.width - scrollX
              );
              const actualHeight = Math.min(
                viewportHeight,
                metrics.height - scrollY
              );

              ctx.drawImage(
                img,
                0,
                0,
                img.width,
                img.height,
                scrollX,
                scrollY,
                actualWidth,
                actualHeight
              );

              resolve();
            } catch (error) {
              reject(error);
            }
          };

          img.onerror = () => {
            reject(new Error(`Failed to load tile ${captureCount + 1}`));
          };

          img.src = response;
        });

        captureCount++;
      }
    }

    // Restore original scroll position
    window.scrollTo(originalScrollX, originalScrollY);

    console.log("[full-page] Stitching complete");

    // Return the full page screenshot
    return canvas.toDataURL("image/png", 0.95);
  } catch (error) {
    // Restore scroll position on error
    window.scrollTo(originalScrollX, originalScrollY);
    throw error;
  }
};

/**
 * Capture and download full page screenshot
 */
export const captureAndDownloadFullPage = async (): Promise<void> => {
  try {
    console.log("[full-page] Starting full page capture...");

    const screenshot = await captureFullPage();

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `fullpage-${timestamp}.png`;

    await browser.runtime.sendMessage({
      type: "DOWNLOAD_SCREENSHOT",
      payload: {
        dataUrl: screenshot,
        filename: filename,
      },
    });

    console.log("[full-page] Full page screenshot downloaded");

    // Show success notification
    await browser.runtime.sendMessage({
      type: "SHOW_NOTIFICATION",
      payload: {
        title: "Full Page Captured",
        message: "Full page screenshot saved successfully",
      },
    });
  } catch (error) {
    console.error("[full-page] Failed:", error);

    await browser.runtime.sendMessage({
      type: "SHOW_NOTIFICATION",
      payload: {
        title: "Capture Failed",
        message: error instanceof Error ? error.message : "Unknown error",
      },
    });

    throw error;
  }
};
