# The Windows program

`main.go` opens one window and shows the page in it through Microsoft's WebView2. The page (`page.html`, written by `node build.js` in the folder above) is compiled into the program and answered from memory at `https://ur.localhost/`, an address that never leaves the computer. If WebView2 is missing, fails, or shows nothing for 25 seconds, the program saves the page under `%LocalAppData%\RoyalGameOfUr` and opens it in the normal browser.

```
node build.js
cd windows
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o Royal-Game-of-Ur.exe .
```

Icon, version data and manifest are in `rsrc_windows_amd64.syso`, made from `app.rc`:

```
x86_64-w64-mingw32-windres app.rc -O coff -o rsrc_windows_amd64.syso
```

The icon comes from `tools/icon.py`.
