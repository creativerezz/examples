/**
 * Hotkey handler for element yanking (⌘C/Ctrl+C hold)
 */

import { ElementOverlay } from "./element-overlay";
import type { CapturedElement } from "./element-grabber";
import {
  extractHTMLSnippet,
  generateElementSelector,
  getReactComponentInfo,
  copyElementToClipboard,
} from "./element-grabber";
import { captureElementScreenshot } from "./screenshot-capture";

const HOLD_DURATION = 500; // ms to hold before activating

export class YankHotkey {
  private overlay: ElementOverlay;
  private isActive = false;
  private holdTimer: number | null = null;
  private lastHoveredElement: Element | null = null;
  private isProcessing = false;

  constructor() {
    this.overlay = new ElementOverlay();
    this.init();
  }

  private init() {
    // Track mouse movement
    document.addEventListener("mousemove", this.handleMouseMove, {
      passive: true,
    });

    // Track keydown for activation
    document.addEventListener("keydown", this.handleKeyDown);

    // Track keyup for deactivation
    document.addEventListener("keyup", this.handleKeyUp);

    // Handle click when active
    document.addEventListener("click", this.handleClick, { capture: true });
  }

  private handleMouseMove = (event: MouseEvent) => {
    const target = event.target as Element;
    if (target) {
      this.lastHoveredElement = target;

      if (this.isActive) {
        this.overlay.update(target);
      }
    }
  };

  private handleKeyDown = (event: KeyboardEvent) => {
    // Check for Command-C (Mac) or Ctrl-C (Windows/Linux)
    const isCommandC = (event.metaKey || event.ctrlKey) && event.key === "c";

    if (!isCommandC || this.isActive || this.holdTimer) {
      return;
    }

    // Start hold timer
    this.holdTimer = window.setTimeout(() => {
      this.activate();
    }, HOLD_DURATION);
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    const isCommandC = (event.metaKey || event.ctrlKey) && event.key === "c";

    if (isCommandC) {
      // Cancel activation if key released before hold duration
      if (this.holdTimer) {
        clearTimeout(this.holdTimer);
        this.holdTimer = null;
      }

      // Deactivate if was active
      if (this.isActive) {
        this.deactivate();
      }
    }
  };

  private handleClick = async (event: MouseEvent) => {
    if (!this.isActive || this.isProcessing || !this.lastHoveredElement) {
      return;
    }

    // Prevent default click behavior
    event.preventDefault();
    event.stopPropagation();

    this.isProcessing = true;

    try {
      await this.captureElement(this.lastHoveredElement);
    } catch (error) {
      console.error("[yank] Failed to capture element:", error);

      browser.runtime.sendMessage({
        type: "SHOW_NOTIFICATION",
        payload: {
          title: "Capture Failed",
          message: error instanceof Error ? error.message : "Unknown error",
        },
      });
    } finally {
      this.isProcessing = false;
      this.deactivate();
    }
  };

  private activate() {
    this.isActive = true;
    this.holdTimer = null;
    this.overlay.show();

    // Update overlay immediately if hovering over element
    if (this.lastHoveredElement) {
      this.overlay.update(this.lastHoveredElement);
    }

    // Change cursor
    document.body.style.cursor = "crosshair";

    console.log("[yank] Activated - click to capture element");
  }

  private deactivate() {
    this.isActive = false;
    this.overlay.hide();

    // Restore cursor
    document.body.style.cursor = "";

    console.log("[yank] Deactivated");
  }

  private async captureElement(element: Element) {
    console.log("[yank] Capturing element:", element);

    // Extract HTML
    const htmlSnippet = extractHTMLSnippet(element);

    // Get React component info
    const componentStack = getReactComponentInfo(element);

    // Generate selector
    const selector = generateElementSelector(element);

    // Capture screenshot
    let screenshot: string | null = null;
    try {
      screenshot = await captureElementScreenshot(element);
    } catch (error) {
      console.warn("[yank] Screenshot capture failed:", error);
    }

    // Create captured element object
    const capturedElement: CapturedElement = {
      id: Date.now().toString(),
      htmlSnippet,
      componentStack,
      screenshot: screenshot || undefined,
      selector,
      timestamp: Date.now(),
      url: window.location.href,
      title: document.title,
      tagName: element.tagName,
      className: element.className.toString(),
    };

    // Copy to clipboard
    await copyElementToClipboard(capturedElement);

    // Save to storage
    await browser.runtime.sendMessage({
      type: "SAVE_ELEMENT",
      payload: capturedElement,
    });

    // Show success notification
    await browser.runtime.sendMessage({
      type: "SHOW_NOTIFICATION",
      payload: {
        title: "Element Yanked",
        message: `<${element.tagName.toLowerCase()}> copied to clipboard`,
      },
    });

    console.log("[yank] Element captured successfully");
  }

  destroy() {
    document.removeEventListener("mousemove", this.handleMouseMove);
    document.removeEventListener("keydown", this.handleKeyDown);
    document.removeEventListener("keyup", this.handleKeyUp);
    document.removeEventListener("click", this.handleClick, { capture: true });

    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
    }

    this.overlay.destroy();
  }
}
