"""Standalone desktop app launcher for PixelCraft Realms."""
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import webbrowser

from app import app


def find_free_port(preferred=5050):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(('127.0.0.1', preferred)) != 0:
            return preferred
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def start_server(port):
    app.run(host='127.0.0.1', port=port, debug=False, use_reloader=False)


def wait_for_server(port, timeout=10.0):
    deadline = time.time() + timeout
    while time.time() < deadline:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(('127.0.0.1', port)) == 0:
                return True
        time.sleep(0.1)
    return False


def launch_app_window(url):
    # 1. Try native pywebview window if installed
    try:
        import webview
        webview.create_window('Beyond the Mist', url, width=1280, height=800, resizable=True)
        webview.start()
        return
    except ImportError:
        pass

    # 2. Fall back to Edge / Chrome standalone --app window with its own profile dir
    #    so proc.wait() blocks until the game window is actually closed.
    profile_dir = os.path.join(tempfile.gettempdir(), 'pixelcraft_realms_profile')
    os.makedirs(profile_dir, exist_ok=True)
    candidates = [
        r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
        r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
        r'C:\Program Files\Google\Chrome\Application\chrome.exe',
        r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
    ]
    for exe in candidates:
        if os.path.exists(exe):
            t0 = time.time()
            proc = subprocess.Popen([
                exe,
                f'--app={url}',
                f'--user-data-dir={profile_dir}',
                '--window-size=1280,800',
                '--no-first-run',
                '--no-default-browser-check',
            ])
            proc.wait()
            # If the browser handed off to an existing instance and returned immediately,
            # keep the server alive so the page doesn't get ERR_CONNECTION_REFUSED.
            if time.time() - t0 < 2.0:
                print(f'PixelCraft Realms running at {url} — close this window to stop the server.')
                try:
                    while True:
                        time.sleep(1)
                except KeyboardInterrupt:
                    pass
            return

    # 3. Last resort: default browser
    webbrowser.open(url)
    print(f'PixelCraft Realms running at {url} — close this window to stop the server.')
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    port = find_free_port(5050)
    t = threading.Thread(target=start_server, args=(port,), daemon=True)
    t.start()
    if not wait_for_server(port):
        print('Failed to start local game server.')
        sys.exit(1)
    launch_app_window(f'http://127.0.0.1:{port}')
    sys.exit(0)
