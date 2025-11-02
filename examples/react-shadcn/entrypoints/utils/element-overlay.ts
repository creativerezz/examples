/**
 * Visual overlay for element selection
 */

export class ElementOverlay {
  private overlay: HTMLDivElement | null = null;
  private tooltip: HTMLDivElement | null = null;
  private isActive = false;

  constructor() {
    this.createOverlay();
  }

  private createOverlay() {
    // Create overlay element
    this.overlay = document.createElement("div");
    this.overlay.style.cssText = `
      position: fixed;
      pointer-events: none;
      z-index: 999999;
      border: 2px solid #3b82f6;
      background: rgba(59, 130, 246, 0.1);
      box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.3);
      transition: all 0.1s ease;
      display: none;
    `;

    // Create tooltip
    this.tooltip = document.createElement("div");
    this.tooltip.style.cssText = `
      position: fixed;
      pointer-events: none;
      z-index: 999999;
      background: #1f2937;
      color: white;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 11px;
      font-family: monospace;
      white-space: nowrap;
      display: none;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
    `;

    document.body.appendChild(this.overlay);
    document.body.appendChild(this.tooltip);
  }

  show() {
    this.isActive = true;
    if (this.overlay) this.overlay.style.display = "block";
    if (this.tooltip) this.tooltip.style.display = "block";
  }

  hide() {
    this.isActive = false;
    if (this.overlay) this.overlay.style.display = "none";
    if (this.tooltip) this.tooltip.style.display = "none";
  }

  update(element: Element | null) {
    if (!element || !this.isActive || !this.overlay || !this.tooltip) {
      return;
    }

    const rect = element.getBoundingClientRect();

    // Update overlay position
    this.overlay.style.top = `${rect.top}px`;
    this.overlay.style.left = `${rect.left}px`;
    this.overlay.style.width = `${rect.width}px`;
    this.overlay.style.height = `${rect.height}px`;

    // Update tooltip
    const tagName = element.tagName.toLowerCase();
    const className = element.className
      ? `.${element.className.toString().split(" ").slice(0, 2).join(".")}`
      : "";
    const id = element.id ? `#${element.id}` : "";

    this.tooltip.textContent = `<${tagName}${id}${className}>`;

    // Position tooltip above element
    const tooltipX = Math.max(10, rect.left);
    const tooltipY = Math.max(10, rect.top - 25);

    this.tooltip.style.left = `${tooltipX}px`;
    this.tooltip.style.top = `${tooltipY}px`;
  }

  destroy() {
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
    if (this.tooltip) {
      this.tooltip.remove();
      this.tooltip = null;
    }
  }
}
