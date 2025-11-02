/**
 * Element grabbing utilities for capturing HTML and React component info
 */

export interface CapturedElement {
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
}

/**
 * Generate a unique CSS selector for an element
 */
export function generateElementSelector(element: Element): string {
  if (element.id) {
    return `#${element.id}`;
  }

  const path: string[] = [];
  let current: Element | null = element;

  while (current && current.nodeType === Node.ELEMENT_NODE) {
    let selector = current.tagName.toLowerCase();

    if (current.className && typeof current.className === "string") {
      const classes = current.className
        .trim()
        .split(/\s+/)
        .filter((c) => c && !c.startsWith("hover:") && !c.startsWith("focus:"))
        .slice(0, 3);

      if (classes.length > 0) {
        selector += `.${classes.join(".")}`;
      }
    }

    // Add nth-child if there are siblings with the same tag
    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (child) => child.tagName === current!.tagName
      );

      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-child(${index})`;
      }
    }

    path.unshift(selector);
    current = parent;

    // Stop at a reasonable depth
    if (path.length >= 5) break;
  }

  return path.join(" > ");
}

/**
 * Extract HTML snippet from element
 */
export function extractHTMLSnippet(element: Element): string {
  const clone = element.cloneNode(true) as Element;

  // Remove script tags
  const scripts = clone.querySelectorAll("script");
  scripts.forEach((script) => script.remove());

  // Remove inline event handlers
  const allElements = clone.querySelectorAll("*");
  allElements.forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      if (attr.name.startsWith("on")) {
        el.removeAttribute(attr.name);
      }
    });
  });

  // Get outer HTML with pretty formatting
  let html = clone.outerHTML;

  // Basic formatting
  html = html
    .replace(/></g, ">\n<")
    .split("\n")
    .map((line, i) => {
      const indent = "  ".repeat(Math.max(0, i - 1));
      return indent + line.trim();
    })
    .join("\n");

  // Limit length
  if (html.length > 5000) {
    html = html.substring(0, 5000) + "\n... (truncated)";
  }

  return html;
}

/**
 * Get React component ownership stack
 * TODO: Implement with bippy or similar library
 */
export function getReactComponentInfo(element: Element): string[] | undefined {
  try {
    // Check if React is present
    const hasReact = !!(window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;

    if (!hasReact) {
      return undefined;
    }

    // For now, return undefined - full implementation requires bippy integration
    // This would use getFiberStack from bippy to get component hierarchy
    return undefined;
  } catch (error) {
    console.warn("[element-grabber] Failed to get React components:", error);
    return undefined;
  }
}

/**
 * Format captured element data for clipboard
 */
export function formatForClipboard(element: CapturedElement): string {
  let output = "";

  output += `# Element Captured\n\n`;
  output += `**URL**: ${element.url}\n`;
  output += `**Page**: ${element.title}\n`;
  output += `**Tag**: <${element.tagName.toLowerCase()}>\n`;
  output += `**Selector**: \`${element.selector}\`\n`;
  output += `**Time**: ${new Date(element.timestamp).toLocaleString()}\n\n`;

  if (element.componentStack && element.componentStack.length > 0) {
    output += `## React Component Stack\n\n`;
    output += "```\n";
    element.componentStack.forEach((comp, i) => {
      output += `${"  ".repeat(i)}${comp}\n`;
    });
    output += "```\n\n";
  }

  output += `## HTML Snippet\n\n`;
  output += "```html\n";
  output += element.htmlSnippet;
  output += "\n```\n\n";

  output += `---\n`;
  output += `Captured with Screenshot Extension\n`;

  return output;
}

/**
 * Copy element data to clipboard
 */
export async function copyElementToClipboard(element: CapturedElement): Promise<void> {
  const text = formatForClipboard(element);

  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    console.error("Failed to copy to clipboard:", error);
    throw error;
  }
}
