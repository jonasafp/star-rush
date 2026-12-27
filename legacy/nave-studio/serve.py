"""Servidor estático mínimo (sem dependências):  python serve.py [porta]  ->  http://localhost:8080"""
import http.server, sys
http.server.SimpleHTTPRequestHandler.extensions_map.update({'.js': 'text/javascript', '.mjs': 'text/javascript'})
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(s): s.send_header('Cache-Control', 'no-store'); super().end_headers()
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
for p in range(port, port + 20):  # porta ocupada/reservada? tenta a próxima
    try: srv = http.server.ThreadingHTTPServer(('127.0.0.1', p), H); break
    except OSError: pass
else: raise SystemExit('Nenhuma porta livre')
print(f'Nave Studio em http://localhost:{p}'); srv.serve_forever()
