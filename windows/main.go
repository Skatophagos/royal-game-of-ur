//go:build windows

// The Royal Game of Ur as a Windows program: one window that shows the page in Windows' own web view (WebView2, part of
// Windows 11 and of current Windows 10). The page is inside this file. Without WebView2 it opens in the browser instead.
package main

import (
	_ "embed"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unsafe"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"github.com/wailsapp/go-webview2/webviewloader"
	"golang.org/x/sys/windows"
)

//go:embed page.html
var page []byte

const (
	title = "The Royal Game of Ur"
	home  = "https://ur.localhost/" // answered from memory; nothing listens on the network
)

var (
	user32           = windows.NewLazySystemDLL("user32.dll")
	registerClass    = user32.NewProc("RegisterClassExW")
	createWindow     = user32.NewProc("CreateWindowExW")
	defWindowProc    = user32.NewProc("DefWindowProcW")
	showWindow       = user32.NewProc("ShowWindow")
	getMessage       = user32.NewProc("GetMessageW")
	translateMessage = user32.NewProc("TranslateMessage")
	dispatchMessage  = user32.NewProc("DispatchMessageW")
	postQuit         = user32.NewProc("PostQuitMessage")
	loadIcon         = user32.NewProc("LoadIconW")
	loadCursor       = user32.NewProc("LoadCursorW")
	setWindowPos     = user32.NewProc("SetWindowPos")
	getWindowLong    = user32.NewProc("GetWindowLongPtrW")
	setWindowLong    = user32.NewProc("SetWindowLongPtrW")
	getPlacement     = user32.NewProc("GetWindowPlacement")
	setPlacement     = user32.NewProc("SetWindowPlacement")
	monitorFromWin   = user32.NewProc("MonitorFromWindow")
	getMonitorInfo   = user32.NewProc("GetMonitorInfoW")
	systemParameters = user32.NewProc("SystemParametersInfoW")
	getDpiForSystem  = user32.NewProc("GetDpiForSystem")
	setTimer         = user32.NewProc("SetTimer")
	killTimer        = user32.NewProc("KillTimer")
	createBrush      = windows.NewLazySystemDLL("gdi32.dll").NewProc("CreateSolidBrush")
)

type rect struct{ left, top, right, bottom int32 }
type point struct{ x, y int32 }
type message struct {
	hwnd           uintptr
	message        uint32
	wParam, lParam uintptr
	time           uint32
	pt             point
	private        uint32
}
type windowClass struct {
	size, style                        uint32
	proc                               uintptr
	clsExtra, wndExtra                 int32
	instance, icon, cursor, background uintptr
	menuName, className                *uint16
	iconSmall                          uintptr
}
type placement struct {
	length, flags, showCmd uint32
	min, max               point
	normal                 rect
}
type monitorInfo struct {
	size          uint32
	monitor, work rect
	flags         uint32
}

var (
	dir    string // where the web view keeps its files, under %LocalAppData%
	view   *edge.Chromium
	ready  bool
	full   bool
	before placement
)

const (
	wmDestroy, wmMove, wmSize, wmSetFocus = 0x0002, 0x0003, 0x0005, 0x0007
	wmTimer                               = 0x0113
	wmDpiChanged                          = 0x02E0
	overlapped                            = 0x00CF0000 // WS_OVERLAPPEDWINDOW
	gwlStyle                              = ^uintptr(15)
)

func windowProc(hwnd, msg, w, l uintptr) uintptr {
	switch msg {
	case wmSize:
		if ready {
			view.Resize()
		}
	case wmMove:
		if ready {
			view.NotifyParentWindowPositionChanged()
		}
	case wmDpiChanged: // moved to a screen with another scale: Windows proposes the new size
		if !full {
			r := (*rect)(unsafe.Pointer(l))
			setWindowPos.Call(hwnd, 0, uintptr(r.left), uintptr(r.top), uintptr(r.right-r.left), uintptr(r.bottom-r.top), 0x0004|0x0010)
		}
		return 0
	case wmSetFocus:
		if ready {
			view.Focus()
		}
	case wmTimer: // the page has not reported in: better a browser than an empty window
		inBrowser()
		os.Exit(0)
	case wmDestroy:
		postQuit.Call(0)
		return 0
	}
	r, _, _ := defWindowProc.Call(hwnd, msg, w, l)
	return r
}

func fullscreen(hwnd uintptr, on bool) {
	if on == full {
		return
	}
	full = on
	style, _, _ := getWindowLong.Call(hwnd, gwlStyle)
	if on {
		before.length = uint32(unsafe.Sizeof(before))
		getPlacement.Call(hwnd, uintptr(unsafe.Pointer(&before)))
		mon, _, _ := monitorFromWin.Call(hwnd, 2)
		mi := monitorInfo{}
		mi.size = uint32(unsafe.Sizeof(mi))
		getMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi)))
		setWindowLong.Call(hwnd, gwlStyle, style&^overlapped)
		m := mi.monitor
		setWindowPos.Call(hwnd, 0, uintptr(m.left), uintptr(m.top), uintptr(m.right-m.left), uintptr(m.bottom-m.top), 0x0020|0x0200)
	} else {
		setWindowLong.Call(hwnd, gwlStyle, style|overlapped)
		setPlacement.Call(hwnd, uintptr(unsafe.Pointer(&before)))
		setWindowPos.Call(hwnd, 0, 0, 0, 0, 0, 0x0001|0x0002|0x0004|0x0020|0x0200)
	}
}

// open hands a web address or a file to Windows
func open(target string) {
	verb, _ := windows.UTF16PtrFromString("open")
	t, err := windows.UTF16PtrFromString(target)
	if err == nil {
		windows.ShellExecute(0, verb, t, nil, nil, windows.SW_SHOWNORMAL)
	}
}

// inBrowser is the way out where there is no WebView2
func inBrowser() {
	f := filepath.Join(dir, "royal-game-of-ur.html")
	if os.MkdirAll(dir, 0o755) == nil && os.WriteFile(f, page, 0o644) == nil {
		open(f)
	}
}

// Links to other sites belong in the person's own browser. F11 is the usual key for the whole screen.
const script = `document.addEventListener('DOMContentLoaded',()=>window.chrome.webview.postMessage('up'));
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="http"]');if(a){e.preventDefault();window.chrome.webview.postMessage('open '+a.href)}},true);
document.addEventListener('keydown',e=>{if(e.key==='F11'){e.preventDefault();window.chrome.webview.postMessage('full')}},true);`

func main() {
	runtime.LockOSThread()
	base, err := os.UserCacheDir()
	if err != nil {
		base = os.TempDir()
	}
	dir = filepath.Join(base, "RoyalGameOfUr")
	defer func() {
		if recover() != nil {
			inBrowser()
		}
	}()
	if v, err := webviewloader.GetAvailableCoreWebView2BrowserVersionString(""); err != nil || v == "" {
		inBrowser()
		return
	}
	windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED)

	var inst windows.Handle
	windows.GetModuleHandleEx(0, nil, &inst)
	icon, _, _ := loadIcon.Call(uintptr(inst), 1)
	cursor, _, _ := loadCursor.Call(0, 32512)
	brush, _, _ := createBrush.Call(0x8a3a1a) // the page's blue, so that nothing flashes white
	name, _ := windows.UTF16PtrFromString("RoyalGameOfUr")
	caption, _ := windows.UTF16PtrFromString(title)
	wc := windowClass{proc: syscall.NewCallback(windowProc), instance: uintptr(inst), icon: icon, iconSmall: icon, cursor: cursor, background: brush, className: name}
	wc.size = uint32(unsafe.Sizeof(wc))
	registerClass.Call(uintptr(unsafe.Pointer(&wc)))

	// a window of 1240 x 860 in the middle of the desktop, smaller where that does not fit
	var work rect
	systemParameters.Call(0x0030, 0, uintptr(unsafe.Pointer(&work)), 0)
	dpi := int32(96)
	if getDpiForSystem.Find() == nil {
		if d, _, _ := getDpiForSystem.Call(); d > 0 {
			dpi = int32(d)
		}
	}
	w, h := min(1240*dpi/96, work.right-work.left), min(860*dpi/96, work.bottom-work.top)
	x, y := work.left+(work.right-work.left-w)/2, work.top+(work.bottom-work.top-h)/2
	hwnd, _, _ := createWindow.Call(0, uintptr(unsafe.Pointer(name)), uintptr(unsafe.Pointer(caption)), overlapped,
		uintptr(x), uintptr(y), uintptr(w), uintptr(h), 0, 0, uintptr(inst), 0)
	if hwnd == 0 {
		inBrowser()
		return
	}
	showWindow.Call(hwnd, windows.SW_SHOWNORMAL)
	setTimer.Call(hwnd, 1, 25000, 0)

	view = edge.NewChromium()
	view.DataPath = dir
	view.SetErrorCallback(func(error) { // after this the library ends the program
		if !ready {
			inBrowser()
		}
	})
	view.MessageCallback = func(m string, _ *edge.ICoreWebView2, _ *edge.ICoreWebView2WebMessageReceivedEventArgs) {
		if m == "up" {
			killTimer.Call(hwnd, 1)
		} else if m == "full" {
			fullscreen(hwnd, !full)
		} else if u, ok := strings.CutPrefix(m, "open "); ok && (strings.HasPrefix(u, "https://") || strings.HasPrefix(u, "http://")) {
			open(u)
		}
	}
	view.ContainsFullScreenElementChangedCallback = func(v *edge.ICoreWebView2, _ *edge.ICoreWebView2ContainsFullScreenElementChangedEventArgs) {
		if on, err := v.GetContainsFullScreenElement(); err == nil {
			fullscreen(hwnd, on)
		}
	}
	view.WebResourceRequestedCallback = func(_ *edge.ICoreWebView2WebResourceRequest, args *edge.ICoreWebView2WebResourceRequestedEventArgs) {
		r, err := view.Environment().CreateWebResourceResponse(nil, 200, "OK", "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store")
		if err != nil {
			return
		}
		defer r.Release()
		if r.PutByteContent(page) == nil {
			args.PutResponse(r)
		}
	}
	view.Embed(hwnd)
	ready = true
	view.SetBackgroundColour(0x1a, 0x3a, 0x8a, 255)
	if s, err := view.GetSettings(); err == nil {
		s.PutIsStatusBarEnabled(false)
		s.PutAreDevToolsEnabled(false)
		s.PutAreBrowserAcceleratorKeysEnabled(false)
	}
	view.AddWebResourceRequestedFilter(home+"*", edge.COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)
	view.Init(script)
	view.Resize()
	view.Navigate(home)
	view.Focus()

	var msg message
	for {
		r, _, _ := getMessage.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0)
		if int32(r) <= 0 {
			return
		}
		translateMessage.Call(uintptr(unsafe.Pointer(&msg)))
		dispatchMessage.Call(uintptr(unsafe.Pointer(&msg)))
	}
}
