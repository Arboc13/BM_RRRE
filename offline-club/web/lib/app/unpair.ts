import { getAppBridge, onAppEvent } from "./bridge";

/**
 * Inside the app: asks the phone to forget its device token and waits for the "unpaired" event,
 * at most `timeoutMs`. Resolves either way (logout must not hang on the phone). No-op in a browser.
 */
export function unpairAndWait(timeoutMs = 3000): Promise<void> {
  const bridge = getAppBridge();
  if (!bridge) return Promise.resolve();
  return new Promise((resolve) => {
    let off = () => {};
    const done = () => {
      clearTimeout(timer);
      off();
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    off = onAppEvent((e) => {
      if (e.type === "unpaired") done();
    });
    try {
      bridge.unpair();
    } catch (err) {
      console.warn("app: unpair failed", err);
      done();
    }
  });
}
