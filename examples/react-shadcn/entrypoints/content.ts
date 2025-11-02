import {
  captureElementScreenshot,
  downloadScreenshot,
  copyImageToClipboard,
} from "./utils/screenshot-capture";
import { captureAndDownloadFullPage } from "./utils/full-page-capture";
import { YankHotkey } from "./utils/yank-hotkey";

export default defineContentScript({
  matches: ["<all_urls>"],
  main() {
    let lastHoveredElement: Element | null = null;
    let isProcessing = false;

    // Initialize yank hotkey (⌘C hold-to-activate)
    const yankHotkey = new YankHotkey();
    console.log("[Screenshot Extension] Yank hotkey initialized (Hold ⌘C/Ctrl+C to activate)");


    // Track hovered element
    const handleMouseMove = (event: MouseEvent) => {
      const target = event.target as Element;
      if (target) {
        lastHoveredElement = target;
      }
    };

    document.addEventListener("mousemove", handleMouseMove, { passive: true });

    // Screenshot hotkey handler (⌘S/Ctrl+S)
    const handleScreenshotHotkey = async (event: KeyboardEvent) => {
      const isCommandS = (event.metaKey || event.ctrlKey) && event.key === "s";

      if (!isCommandS || isProcessing) {
        return;
      }

      // Prevent default save dialog
      event.preventDefault();
      event.stopPropagation();

      if (!lastHoveredElement) {
        console.warn("[Screenshot] No element hovered");
        return;
      }

      isProcessing = true;

      try {
        console.log("[Screenshot] Capturing element:", lastHoveredElement);

        const screenshot = await captureElementScreenshot(lastHoveredElement);

        if (!screenshot) {
          throw new Error("Failed to capture screenshot");
        }

        // Download the screenshot
        await downloadScreenshot(screenshot);

        // Copy to clipboard
        await copyImageToClipboard(screenshot);

        // Show success notification
        browser.runtime.sendMessage({
          type: "SHOW_NOTIFICATION",
          payload: {
            title: "Screenshot Captured",
            message: "Screenshot downloaded and copied to clipboard",
          },
        });
      } catch (error) {
        console.error("[Screenshot] Failed:", error);

        browser.runtime.sendMessage({
          type: "SHOW_NOTIFICATION",
          payload: {
            title: "Screenshot Failed",
            message: error instanceof Error ? error.message : "Unknown error",
          },
        });
      } finally {
        isProcessing = false;
      }
    };

    // Use capture phase for keyboard events
    document.addEventListener("keydown", handleScreenshotHotkey, {
      capture: true,
    });

    // Listen for messages from popup
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === "CAPTURE_VISIBLE_TAB") {
        browser.runtime
          .sendMessage({ type: "CAPTURE_TAB" })
          .then((dataUrl) => {
            sendResponse({ success: true, dataUrl });
          })
          .catch((error) => {
            sendResponse({ success: false, error: error.message });
          });
        return true;
      }

      if (message.type === "CAPTURE_FULL_PAGE_REQUEST") {
        console.log("[Screenshot] Full page capture request");
        captureAndDownloadFullPage()
          .then(() => {
            sendResponse({ success: true });
          })
          .catch((error) => {
            console.error("[Screenshot] Full page capture failed:", error);
            sendResponse({ success: false, error: error.message });
          });
        return true;
      }
    });

    // Cleanup on unload
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("keydown", handleScreenshotHotkey, {
        capture: true,
      });
      yankHotkey.destroy();
    };
  },
});
