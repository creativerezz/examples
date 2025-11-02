import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Camera,
  Download,
  Copy,
  Check,
  Trash2,
  Maximize2,
  X,
  Layers,
  Code2,
  Image,
} from "lucide-react";

interface Screenshot {
  id: string;
  dataUrl: string;
  timestamp: number;
  url: string;
  title: string;
  type?: "screenshot" | "element";
}

interface CapturedElement extends Screenshot {
  type: "element";
  htmlSnippet: string;
  componentStack?: string[];
  screenshot?: string;
  selector: string;
  tagName: string;
  className: string;
}

function App() {
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<Screenshot[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [capturingFullPage, setCapturingFullPage] = useState(false);

  // Load screenshot history
  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const response = await browser.runtime.sendMessage({
        type: "GET_SCREENSHOTS",
      });
      setHistory(response.screenshots || []);
    } catch (error) {
      console.error("Failed to load history:", error);
    }
  };

  const captureScreenshot = async () => {
    setCapturing(true);
    try {
      const dataUrl = await browser.runtime.sendMessage({ type: "CAPTURE_TAB" });
      if (dataUrl) {
        setScreenshot(dataUrl);

        // Save to history
        const tabs = await browser.tabs.query({
          active: true,
          currentWindow: true,
        });
        const activeTab = tabs[0];

        await browser.runtime.sendMessage({
          type: "SAVE_SCREENSHOT",
          payload: {
            dataUrl,
            url: activeTab?.url || "",
            title: activeTab?.title || "Screenshot",
          },
        });

        await loadHistory();
      }
    } catch (error) {
      console.error("Failed to capture screenshot:", error);
    } finally {
      setCapturing(false);
    }
  };

  const captureFullPage = async () => {
    setCapturingFullPage(true);
    try {
      const tabs = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      const activeTab = tabs[0];

      if (activeTab?.id) {
        await browser.tabs.sendMessage(activeTab.id, {
          type: "CAPTURE_FULL_PAGE_REQUEST",
        });
        await loadHistory();
      }
    } catch (error) {
      console.error("Failed to capture full page:", error);
    } finally {
      setCapturingFullPage(false);
    }
  };

  const downloadScreenshot = async () => {
    if (!screenshot) return;

    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      await browser.runtime.sendMessage({
        type: "DOWNLOAD_SCREENSHOT",
        payload: {
          dataUrl: screenshot,
          filename: `screenshot-${timestamp}.png`,
        },
      });
    } catch (error) {
      console.error("Failed to download screenshot:", error);
    }
  };

  const copyToClipboard = async () => {
    if (!screenshot) return;

    try {
      const response = await fetch(screenshot);
      const blob = await response.blob();

      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy to clipboard:", error);
    }
  };

  const deleteScreenshot = async (id: string) => {
    try {
      await browser.runtime.sendMessage({
        type: "DELETE_SCREENSHOT",
        payload: id,
      });
      await loadHistory();
    } catch (error) {
      console.error("Failed to delete screenshot:", error);
    }
  };

  const clearHistory = async () => {
    try {
      await browser.runtime.sendMessage({ type: "CLEAR_SCREENSHOTS" });
      setHistory([]);
      setScreenshot(null);
    } catch (error) {
      console.error("Failed to clear history:", error);
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div className="w-[400px] h-[700px] bg-white flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-4 text-white">
        <div className="flex items-center space-x-2 mb-2">
          <Camera className="w-6 h-6" />
          <h1 className="text-xl font-semibold">Screenshot Tool</h1>
        </div>
        <p className="text-xs text-blue-100">
          Hold ⌘C to yank elements • Press ⌘S for quick screenshot
        </p>
      </div>

      {/* Stats */}
      <div className="p-4 bg-gray-50 border-b border-gray-200">
        <div className="flex gap-3">
          <div className="flex-1 bg-white p-3 rounded-lg shadow-sm">
            <div className="text-xs text-gray-500 uppercase font-semibold mb-1">
              Total
            </div>
            <div className="text-2xl font-bold text-blue-600">
              {history.length}
            </div>
          </div>
          <div className="flex-1 bg-white p-3 rounded-lg shadow-sm">
            <div className="text-xs text-gray-500 uppercase font-semibold mb-1">
              Recent
            </div>
            <div className="text-2xl font-bold text-blue-600">
              {history.filter((s) => Date.now() - s.timestamp < 3600000).length}
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="p-4 space-y-2 border-b border-gray-200">
        <Button
          onClick={captureScreenshot}
          disabled={capturing}
          className="w-full bg-blue-600 hover:bg-blue-700"
          size="lg"
        >
          <Camera className="w-4 h-4 mr-2" />
          {capturing ? "Capturing..." : "Capture Visible Area"}
        </Button>

        <Button
          onClick={captureFullPage}
          disabled={capturingFullPage}
          variant="outline"
          className="w-full"
        >
          <Layers className="w-4 h-4 mr-2" />
          {capturingFullPage ? "Capturing Full Page..." : "Capture Full Page"}
        </Button>

        {screenshot && (
          <div className="flex gap-2 pt-2">
            <Button
              onClick={downloadScreenshot}
              variant="outline"
              className="flex-1"
              size="sm"
            >
              <Download className="w-3 h-3 mr-1" />
              Download
            </Button>

            <Button
              onClick={copyToClipboard}
              variant="outline"
              className="flex-1"
              size="sm"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 mr-1" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 mr-1" />
                  Copy
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {/* History */}
      <div className="flex-1 overflow-y-auto">
        {history.length === 0 ? (
          <div className="p-8 text-center text-gray-400">
            <Camera className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">No screenshots yet</p>
            <p className="text-xs mt-1">
              Capture your first screenshot to get started
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 py-2 flex items-center justify-between bg-gray-50 border-b border-gray-200">
              <span className="text-xs font-semibold text-gray-600 uppercase">
                History ({history.length})
              </span>
              <Button
                onClick={clearHistory}
                variant="ghost"
                size="sm"
                className="h-6 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                Clear All
              </Button>
            </div>
            {history.map((item) => {
              const isElement = item.type === "element";
              const element = isElement ? (item as CapturedElement) : null;
              const thumbnailSrc = isElement
                ? element?.screenshot || item.dataUrl
                : item.dataUrl;

              return (
                <div
                  key={item.id}
                  className="p-3 border-b border-gray-100 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex gap-3">
                    {thumbnailSrc && (
                      <img
                        src={thumbnailSrc}
                        alt={isElement ? "Element capture" : "Screenshot"}
                        className="w-20 h-20 object-cover rounded border border-gray-200 cursor-pointer hover:border-blue-500 transition-colors"
                        onClick={() => setPreviewImage(thumbnailSrc)}
                      />
                    )}
                    {!thumbnailSrc && (
                      <div className="w-20 h-20 rounded border border-gray-200 bg-gray-100 flex items-center justify-center">
                        <Code2 className="w-8 h-8 text-gray-400" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded ${
                            isElement
                              ? "bg-purple-100 text-purple-700"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {isElement ? (
                            <>
                              <Code2 className="w-3 h-3" />
                              Element
                            </>
                          ) : (
                            <>
                              <Image className="w-3 h-3" />
                              Screenshot
                            </>
                          )}
                        </span>
                        {element && (
                          <span className="text-xs text-gray-500 font-mono">
                            &lt;{element.tagName.toLowerCase()}&gt;
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-medium text-gray-900 truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-gray-500 truncate mt-0.5">
                        {item.url}
                      </div>
                      <div className="text-xs text-gray-400 mt-1">
                        {formatTime(item.timestamp)}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      {thumbnailSrc && (
                        <Button
                          onClick={() => setPreviewImage(thumbnailSrc)}
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0"
                        >
                          <Maximize2 className="w-3 h-3" />
                        </Button>
                      )}
                      <Button
                        onClick={() => deleteScreenshot(item.id)}
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-[90%] max-h-[90%]">
            <Button
              onClick={() => setPreviewImage(null)}
              variant="ghost"
              size="sm"
              className="absolute -top-10 right-0 text-white hover:bg-white/20"
            >
              <X className="w-5 h-5" />
            </Button>
            <img
              src={previewImage}
              alt="Preview"
              className="max-w-full max-h-[90vh] rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
