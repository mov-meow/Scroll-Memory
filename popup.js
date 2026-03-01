// Scroll Memory - Popup Script

const enabledToggle = document.getElementById("enabledToggle");
const persistToggle = document.getElementById("persistToggle");
const clearBtn = document.getElementById("clearBtn");
const savedCount = document.getElementById("savedCount");
const currentStatus = document.getElementById("currentStatus");
const statusText = document.getElementById("statusText");
const themeToggle = document.getElementById("themeToggle");

// Theme management
async function loadTheme() {
  try {
    const result = await chrome.storage.local.get(["scrollMemoryTheme"]);
    const theme = result.scrollMemoryTheme || "light";
    applyTheme(theme);
  } catch (error) {
    console.error("Error loading theme:", error);
  }
}

function applyTheme(theme) {
  if (theme === "dark") {
    document.body.classList.add("dark");
    themeToggle.textContent = "☀️";
    themeToggle.title = "Switch to light mode";
  } else {
    document.body.classList.remove("dark");
    themeToggle.textContent = "🌙";
    themeToggle.title = "Switch to dark mode";
  }
}

async function toggleTheme() {
  const isDark = document.body.classList.contains("dark");
  const newTheme = isDark ? "light" : "dark";
  applyTheme(newTheme);

  try {
    await chrome.storage.local.set({ scrollMemoryTheme: newTheme });
  } catch (error) {
    console.error("Error saving theme:", error);
  }
}

// Update status badge
function updateStatusBadge(enabled) {
  statusText.textContent = enabled ? "Active" : "Paused";
}

// Load settings and stats
async function loadData() {
  try {
    // Load settings
    const settings = await chrome.storage.local.get([
      "scrollMemoryEnabled",
      "persistAcrossRestarts",
    ]);
    const isEnabled = settings.scrollMemoryEnabled !== false;
    enabledToggle.checked = isEnabled;
    persistToggle.checked = settings.persistAcrossRestarts !== false;
    updateStatusBadge(isEnabled);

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
        if (scrollY > 0) {
          currentStatus.textContent = `${Math.round(scrollY)}px`;
        } else {
          currentStatus.textContent = "Top";
        }
      } else {
        currentStatus.textContent = "None";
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
  try {
    const allData = await chrome.storage.local.get(null);
    const scrollKeys = Object.keys(allData).filter((key) =>
      key.startsWith("scroll_"),
    );

    if (scrollKeys.length > 0) {
      await chrome.storage.local.remove(scrollKeys);
      savedCount.textContent = "0";
      currentStatus.textContent = "None";

      // Show brief success message
      const originalText = clearBtn.innerHTML;
      clearBtn.innerHTML = '<span class="icon">✓</span> Cleared!';
      clearBtn.style.background = "#f0fdf4";
      clearBtn.style.borderColor = "#86efac";
      clearBtn.style.color = "#16a34a";

      setTimeout(() => {
        clearBtn.innerHTML = originalText;
        clearBtn.style.background = "";
        clearBtn.style.borderColor = "";
        clearBtn.style.color = "";
      }, 1500);
    }
  } catch (error) {
    console.error("Error clearing positions:", error);
  }
}

// Event listeners
enabledToggle.addEventListener("change", (e) => {
  saveSetting("scrollMemoryEnabled", e.target.checked);
  updateStatusBadge(e.target.checked);
});

persistToggle.addEventListener("change", (e) => {
  saveSetting("persistAcrossRestarts", e.target.checked);
});

clearBtn.addEventListener("click", clearAllPositions);

themeToggle.addEventListener("click", toggleTheme);

// Initialize
loadTheme();
loadData();

// Reload stats when popup is opened
chrome.storage.onChanged.addListener((changes) => {
  if (changes.scrollMemoryTheme) {
    applyTheme(changes.scrollMemoryTheme.newValue);
  }
  loadData();
});
