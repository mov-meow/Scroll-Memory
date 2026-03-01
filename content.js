// Scroll Memory - Content Script
// Saves and restores scroll position for each URL

(function () {
  "use strict";

  const SAVE_DELAY = 500; // Debounce scroll saves
  const STORAGE_PREFIX = "scroll_";
  let saveTimeout = null;
  let isRestoring = false;
  let settings = {
    enabled: true,
    persistAcrossRestarts: true,
  };

  // Get storage key for current URL
  function getStorageKey() {
    // Use full URL as key for precise matching
    return STORAGE_PREFIX + window.location.href;
  }

  // Check if extension context is valid
  function isExtensionContextValid() {
    try {
      return chrome.runtime && chrome.runtime.id;
    } catch (e) {
      return false;
    }
  }

  // Load settings from storage
  async function loadSettings() {
    if (!isExtensionContextValid()) return;

    try {
      const result = await chrome.storage.local.get([
        "scrollMemoryEnabled",
        "persistAcrossRestarts",
      ]);
      settings.enabled = result.scrollMemoryEnabled !== false; // Default true
      settings.persistAcrossRestarts = result.persistAcrossRestarts !== false; // Default true
    } catch (error) {
      // Silently fail if extension context is invalidated
      if (!isExtensionContextValid()) return;
      console.error("Scroll Memory: Error loading settings:", error);
    }
  }

  // Save scroll position
  async function saveScrollPosition() {
    if (!settings.enabled || !isExtensionContextValid()) return;

    const scrollY = window.scrollY || window.pageYOffset;
    const scrollX = window.scrollX || window.pageXOffset;
    const key = getStorageKey();

    const data = {
      y: scrollY,
      x: scrollX,
      timestamp: Date.now(),
      title: document.title,
    };

    try {
      await chrome.storage.local.set({ [key]: data });
    } catch (error) {
      // Silently fail if extension context is invalidated (e.g., extension updated)
      if (!isExtensionContextValid()) {
        // Stop further execution if context is invalid
        window.removeEventListener("scroll", handleScroll);
        return;
      }
      console.error("Scroll Memory: Error saving position:", error);
    }
  }

  // Restore scroll position
  async function restoreScrollPosition() {
    if (!settings.enabled || !isExtensionContextValid()) return;

    const key = getStorageKey();

    try {
      const result = await chrome.storage.local.get([key]);
      const savedData = result[key];

      if (savedData && savedData.y !== undefined) {
        isRestoring = true;

        // Wait for page to be fully loaded and rendered
        if (document.readyState === "complete") {
          scrollToPosition(savedData);
        } else {
          window.addEventListener("load", () => scrollToPosition(savedData), {
            once: true,
          });
        }
      }
    } catch (error) {
      if (!isExtensionContextValid()) return;
      console.error("Scroll Memory: Error restoring position:", error);
    }
  }

  // Perform the actual scroll
  function scrollToPosition(savedData) {
    // Try to scroll multiple times to handle dynamic content loading
    let attempts = 0;
    const maxAttempts = 10;

    const attemptScroll = () => {
      window.scrollTo({
        top: savedData.y,
        left: savedData.x,
        behavior: "instant",
      });

      attempts++;

      // Check if we've reached the target position
      const currentY = window.scrollY || window.pageYOffset;
      const tolerance = 50; // Allow 50px tolerance

      if (
        Math.abs(currentY - savedData.y) > tolerance &&
        attempts < maxAttempts
      ) {
        setTimeout(attemptScroll, 100);
      } else {
        isRestoring = false;
      }
    };

    attemptScroll();
  }

  // Debounced scroll handler
  function handleScroll() {
    if (isRestoring) return; // Don't save while restoring

    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(saveScrollPosition, SAVE_DELAY);
  }

  // Clean up old entries (keep only last 100 URLs)
  async function cleanupOldEntries() {
    try {
      const allData = await chrome.storage.local.get(null);
      const scrollEntries = Object.entries(allData)
        .filter(([key]) => key.startsWith(STORAGE_PREFIX))
        .sort((a, b) => (b[1].timestamp || 0) - (a[1].timestamp || 0));

      if (scrollEntries.length > 100) {
        const toRemove = scrollEntries.slice(100).map(([key]) => key);
        await chrome.storage.local.remove(toRemove);
      }
    } catch (error) {
      console.error("Scroll Memory: Error cleaning up:", error);
    }
  }

  // Initialize
  async function init() {
    await loadSettings();

    if (!settings.enabled) return;

    // Restore position on page load
    await restoreScrollPosition();

    // Save position on scroll
    window.addEventListener("scroll", handleScroll, { passive: true });

    // Save position before page unload
    window.addEventListener("beforeunload", () => {
      clearTimeout(saveTimeout);
      saveScrollPosition();
    });

    // Clean up old entries periodically
    cleanupOldEntries();

    // Listen for settings changes
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local") {
        if (changes.scrollMemoryEnabled) {
          settings.enabled = changes.scrollMemoryEnabled.newValue !== false;
        }
        if (changes.persistAcrossRestarts) {
          settings.persistAcrossRestarts =
            changes.persistAcrossRestarts.newValue !== false;
        }
      }
    });
  }

  // Start when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
