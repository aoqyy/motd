# Install MOTD

Open MOTD in a browser with web app installation support. In Edge, use **Install** in MOTD if shown, the address-bar install icon, or **Settings and more → More tools → Apps → Install this site as an app**. Chrome offers installation in its address bar or app menu. [MOTD live demo](https://aoqyy.github.io/motd/) · [Microsoft Edge app installation](https://support.microsoft.com/en-us/edge/install-manage-or-uninstall-apps-in-microsoft-edge)

## Windows startup

1. In Edge, open `edge://apps` and select **Details** for MOTD. Choose **Create Desktop shortcut** if you want a shortcut.
2. Turn on **Auto-start on device login** from the app’s Edge details. To use the Windows Startup folder, press Win+R, enter `shell:startup` and copy the app shortcut there. [Windows startup applications](https://support.microsoft.com/en-us/windows/experience/startup-boot/configure-startup-applications-in-windows)
3. In the standalone window, drag MOTD to the second screen or use Win+Shift+Left/Right. Windows and the browser manage window placement. MOTD restores the last-used mode by default.

## Offline and updates

Open the app online once to cache its shell. The dashboard, settings and local commands then work offline. Weather, releases and activity can show cached data. Searches and outbound links require a network.

Close all open MOTD tabs and standalone windows to allow a waiting application update to activate when you next open the app.

## Local preview

Open `index.html` directly for a quick preview. To try installation and offline behavior, run a static server from the repository root.

```sh
npx http-server . -a 127.0.0.1 -p 8000
```

Open [MOTD on localhost](http://127.0.0.1:8000/). The dashboard itself uses no build step or runtime JavaScript dependencies.
