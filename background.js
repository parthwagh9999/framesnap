// FrameSnap — Instant Capture & Launch Offline Studio
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab?.windowId) return;
  try {
    await chrome.action.setBadgeText({ text: "" });
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
    await chrome.storage.session.set({
      fsCapture: dataUrl,
      fsTitle: tab.title || "screenshot",
      fsError: ""
    });
    await chrome.tabs.create({ url: chrome.runtime.getURL("editor/editor.html") });
  } catch (err) {
    await chrome.action.setBadgeText({ text: "!" });
    await chrome.action.setBadgeBackgroundColor({ color: "#EF4444" });
    await chrome.storage.session.set({
      fsCapture: "",
      fsError: "Chrome blocks screenshots on internal chrome:// pages and the Chrome Web Store. Switch to a regular webpage and click FrameSnap again."
    });
    await chrome.tabs.create({ url: chrome.runtime.getURL("editor/editor.html") });
    setTimeout(() => { chrome.action.setBadgeText({ text: "" }).catch(() => {}); }, 5000);
  }
});
