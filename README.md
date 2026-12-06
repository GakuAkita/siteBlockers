# Site Blocker

A Chrome extension that blocks web pages whose address starts with sites you choose. You can lock a block for a set time, so it can't be undone until the timer runs out.

## Features

- **Block any site.** Any page whose address starts with an entry is blocked, for example `www.youtube.com` or `www.reddit.com/r/all`.
- **YouTube is the default.** The site pull-down has YouTube selected, so you only need to pick a time and click **Block**.
- **Lock timers.** Block a site for 30 minutes up to 24 hours. While it's locked, it can't be removed. When the timer ends, the site is unblocked automatically.
- **Extend.** Add more time to a lock that's already running, or start a lock on a site that has no timer.
- **Countdown.** The blocked page shows how long is left until the site opens again.
- **Synced.** Your block list is saved with your Chrome account, so it carries across browsers where you're signed in.

## Install

The extension isn't on the Chrome Web Store, so you load it yourself:

1. Download this repository. Either click **Code → Download ZIP** on GitHub and unzip it, or run:
   ```
   git clone https://github.com/GakuAkita/siteBlockers.git
   ```
2. In Chrome, go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `siteBlockers` folder (the one that contains `manifest.json`).
5. Optional: click the puzzle-piece icon in the toolbar and pin **Site Blocker**.

It also works in other Chromium browsers, such as Edge (`edge://extensions`) and Brave.

## How to use

Click the **Site Blocker** icon in the toolbar to open the settings page. When you first install it, `www.youtube.com` is already on the list with no timer, so you can remove it if you don't want it.

### Block a site

1. Pick a site in the pull-down: **YouTube** (selected by default) or **X** (`x.com`). To block anything else, choose **Other site…** and type its address, for example `www.example.com`.
2. Pick how long to block it:
   - **No timer:** blocked until you remove it. You can remove it at any time.
   - **30 minutes to 24 hours:** locked. You can't remove it until the time runs out.
3. Click **Block**. If you chose a timer, confirm the prompt.

### Extend or lock a site

Each site in the list has its own time pull-down and a button next to it:

- **Extend** (site is already locked): adds the chosen time on top of what's left. For example, 20 minutes left plus 1 hour gives 1 hour 20 minutes.
- **Lock** (site has no timer): starts a lock from now.

### Remove a site

Click **Remove**. The button is greyed out while the site is locked.

## How matching works

- An entry blocks every page whose address **starts with** it. `www.youtube.com` blocks all of YouTube. `www.reddit.com/r/all` blocks only that part of Reddit.
- `http://`, `https://` and a trailing `/` are removed when you add a site, so `https://www.youtube.com/` is saved as `www.youtube.com`.
- Leaving out `www.` covers more. `youtube.com` also blocks `www.youtube.com` and `m.youtube.com`, but `www.youtube.com` doesn't block `m.youtube.com`.

## Notes

- Lock timers are meant to help you stay focused, not to be impossible to undo. Someone could still disable or remove the extension at `chrome://extensions`.
- The extension asks for access to all sites only so it can redirect the pages on your list. It doesn't read or collect what you browse.

## Update

If you installed with `git clone`, run `git pull` in the folder. If you downloaded the ZIP, download it again and replace the folder. Then open `chrome://extensions` and click the reload button on **Site Blocker**.
