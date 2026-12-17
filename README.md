# Link Peek

Quick Look for links in Chrome: point at a link, press **Space** to preview it, press **Space** again to close.

## Install

1. Download this repo: **Code → Download ZIP**, then unzip it. Keep the folder somewhere permanent, because Chrome loads the extension from it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the unzipped folder.
4. Reload any tabs that were already open.

## Use

| Action | Key |
|---|---|
| Preview the link under the pointer | Space |
| Close the preview | Space or Esc, or click outside it |

- **Links to the same site** open in an overlay on top of the page.
- **Links to another site** (for example a GitLab merge request linked from Jira) open in a small window centred over Chrome. This keeps you logged in, because Chrome blocks login cookies for sites shown inside another site's page. The window also closes when you click back into another Chrome window.
- Space works as normal while you are typing in a text field.

## Update

Download the new version, replace the folder, and click **↻** on the Link Peek card in `chrome://extensions`.

## Permissions

- **Read and change data on all websites:** needed to preview links on any page.
- **declarativeNetRequest:** some sites refuse to be shown inside another page. While a same-site preview is open, the extension removes those blocking headers, only in that tab, and restores them when the preview closes.
- **storage:** remembers which window is the preview window.

Nothing is collected or sent anywhere; everything runs in your browser.

## Limits

- "Same site" compares the last two parts of the address (`gitlab.com`, `atlassian.net`). For addresses like `bbc.co.uk` this can open a link from another site in the overlay, where it shows logged out.
- A site may still refuse to load in the overlay; use **Open ↗** in the preview bar to open it in a new tab.
