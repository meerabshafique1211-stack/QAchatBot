import type { Page } from "playwright";

export interface CapturedConsoleError {
  type: string;
  text: string;
  timestamp: string;
}

export interface CapturedRequest {
  method: string;
  url: string;
  resourceType: string;
  statusCode: number | null;
  timestamp: string;
}

export interface PageCapture {
  consoleErrors: CapturedConsoleError[];
  requests: CapturedRequest[];
  failedRequests: CapturedRequest[];
}

/**
 * Attaches listeners before navigation so we don't miss early console/network
 * activity. Returns a capture object that fills up as the page runs, plus a
 * detach function.
 */
export function attachCapture(page: Page): { capture: PageCapture; detach: () => void } {
  const capture: PageCapture = { consoleErrors: [], requests: [], failedRequests: [] };

  const onConsole = (msg: import("playwright").ConsoleMessage) => {
    if (msg.type() === "error" || msg.type() === "warning") {
      capture.consoleErrors.push({
        type: msg.type(),
        text: msg.text().slice(0, 500),
        timestamp: new Date().toISOString(),
      });
    }
  };

  const onPageError = (err: Error) => {
    capture.consoleErrors.push({
      type: "pageerror",
      text: err.message.slice(0, 500),
      timestamp: new Date().toISOString(),
    });
  };

  const onResponse = (response: import("playwright").Response) => {
    const request = response.request();
    capture.requests.push({
      method: request.method(),
      url: response.url(),
      resourceType: request.resourceType(),
      statusCode: response.status(),
      timestamp: new Date().toISOString(),
    });
  };

  const onRequestFailed = (request: import("playwright").Request) => {
    capture.failedRequests.push({
      method: request.method(),
      url: request.url(),
      resourceType: request.resourceType(),
      statusCode: null,
      timestamp: new Date().toISOString(),
    });
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("response", onResponse);
  page.on("requestfailed", onRequestFailed);

  return {
    capture,
    detach: () => {
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
      page.off("response", onResponse);
      page.off("requestfailed", onRequestFailed);
    },
  };
}
