// Scroll Memory - Popup Script

const enabledToggle = document.getElementById("enabledToggle");
const persistToggle = document.getElementById("persistToggle");
const clearBtn = document.getElementById("clearBtn");
const savedCount = document.getElementById("savedCount");
const currentStatus = document.getElementById("currentStatus");

// Load settings and stats
async function loadData() {
  try {
    // Load settings
    const settings = await chrome.storage.local.get([
      "scrollMemoryEnabled",
      "persistAcrossRestarts",
    ]);
    enabledToggle.checked = settings.scrollMemoryEnabled !== false;
    persistToggle.checked = settings.persistAcrossRestarts !== false;

    // Count saved positions
    const allData = await chrome.storage.local.get(null);
    const scrollEntries = Object.keys(allData).filter((key) =>
      key.startsWith("scroll_"),
    );
    savedCount.textContent = scrollEntries.length;

    // Check current page status
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs[0]) {
      const currentKey = "scroll_" + tabs[0].url;
      const currentData = await chrome.storage.local.get([currentKey]);

      if (currentData[currentKey]) {
        const scrollY = currentData[currentKey].y;
        currentStatus.textContent =
          scrollY > 0 ? `Saved at ${Math.round(scrollY)}px` : "Top of page";
      } else {
        currentStatus.textContent = "Not saved yet";
      }
    }
  } catch (error) {
    console.error("Error loading data:", error);
  }
}

// Save setting
async function saveSetting(key, value) {
  try {
    await chrome.storage.local.set({ [key]: value });
  } catch (error) {
    console.error("Error saving setting:", error);
  }
}

// Clear all saved positions
async function clearAllPositions() {
  if (
    !confirm(
      "Are you sure you want to clear all saved scroll positions? This cannot be undone.",
    )
  ) {
    return;
  }

  try {
    const allData = await chrome.storage.local.get(null);
    const scrollKeys = Object.keys(allData).filter((key) =>
      key.startsWith("scroll_"),
    );

    if (scrollKeys.length > 0) {
      await chrome.storage.local.remove(scrollKeys);
      savedCount.textContent = "0";
      currentStatus.textContent = "Not saved yet";

      // Show brief success message
      const originalText = clearBtn.textContent;
      clearBtn.textContent = "✓ Cleared!";
      clearBtn.style.background = "#e8f5e9";
      clearBtn.style.borderColor = "#4CAF50";
      clearBtn.style.color = "#4CAF50";

      setTimeout(() => {
        clearBtn.textContent = originalText;
        clearBtn.style.background = "";
        clearBtn.style.borderColor = "";
        clearBtn.style.color = "";
      }, 2000);
    }
  } catch (error) {
    console.error("Error clearing positions:", error);
    alert("Error clearing positions. Please try again.");
  }
}

// Event listeners
enabledToggle.addEventListener("change", (e) => {
  saveSetting("scrollMemoryEnabled", e.target.checked);
});

persistToggle.addEventListener("change", (e) => {
  saveSetting("persistAcrossRestarts", e.target.checked);
});

clearBtn.addEventListener("click", clearAllPositions);

// Initialize
loadData();

// Reload stats when popup is opened
chrome.storage.onChanged.addListener(() => {
  loadData();
});
