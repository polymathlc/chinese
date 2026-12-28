"""Local preview for the Journey game. Run with the system Python 3."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class PreviewHandler(SimpleHTTPRequestHandler):
    # Reuse browser connections across the sprite sheets, GLB data and modules.
    protocol_version = "HTTP/1.1"
    timeout = 30

    def log_request(self, code="-", size="-"):
        if str(code).startswith(("4", "5")):
            super().log_request(code, size)


class PreviewServer(ThreadingHTTPServer):
    # Older macOS Python builds default to five queued connections.
    request_queue_size = 128


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    handler = partial(PreviewHandler, directory=str(root))
    with PreviewServer(("127.0.0.1", 8765), handler) as server:
        print("Journey preview at http://127.0.0.1:8765/journey/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
