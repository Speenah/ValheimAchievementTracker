// The BepInEx plugin: owns the web server, serves the page from disk, and runs the logic module compiled into it.
// Debug builds can also hot-reload the module (DevModuleLoader.cs); changing this file still needs a game restart.
// Release builds load no assemblies at run time, so stores can review the one DLL as is.
using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using BepInEx;
using BepInEx.Configuration;
using UnityEngine;

namespace AchievementTracker
{
    [BepInPlugin(Guid, "Achievement Tracker", BuildInfo.Version)]
    public partial class HostPlugin : BaseUnityPlugin
    {
        public const string Guid = "speenah.achievementtracker";

        private ConfigEntry<int> _port;
        private ConfigEntry<float> _tick;

        // Swapped atomically so the HTTP thread always sees a consistent module.
        private sealed class Loaded
        {
            public Action Tick;
            public Func<string, string, string> Handle;
            public Action Dispose;
            public string Name;
        }

        private volatile Loaded _module;
        private volatile string _lastError = "";
        private string _lastTickError;
        private float _nextTick;
        private readonly System.Collections.Generic.List<TcpListener> _listeners = [];
        private volatile bool _stopping;
        private int _activeClients;
        // More than this many open connections at once are dropped, so stalled clients can't tie up the thread pool.
        private const int MaxClients = 32;
        private string _pluginDir;

        private void Awake()
        {
            _pluginDir = Path.GetDirectoryName(Info.Location) ?? Path.Combine(Paths.PluginPath, "AchievementTracker");
            _port = Config.Bind("Server", "Port", 8787, "Port for the tracker page: http://localhost:<port>/");
            _tick = Config.Bind("Server", "RefreshSeconds", 1f, "How often the game data snapshot is rebuilt.");
            var builtIn = new TrackerModule(Logger, _pluginDir);
            _module = new Loaded { Tick = builtIn.Tick, Handle = builtIn.Handle, Dispose = builtIn.Dispose, Name = "built-in" };
            DevAwake();
            StartServer();
        }

        // Implemented only in Debug builds, by DevModuleLoader.cs. Release builds compile these calls away.
        partial void DevAwake();
        partial void DevUpdate();
        partial void DevRespond(string path, ref string text);

        private string WebRoot => Path.Combine(_pluginDir, "web");

        private void Update()
        {
            DevUpdate();

            var now = Time.unscaledTime;
            if (now < _nextTick) return;
            _nextTick = now + Mathf.Max(0.2f, _tick.Value);
            var mod = _module;
            if (mod == null) return;
            try { mod.Tick(); _lastTickError = null; }
            catch (Exception e)
            {
                var msg = (e.InnerException ?? e).ToString();
                if (msg != _lastTickError) Logger.LogError("Module tick failed: " + msg);
                _lastTickError = msg;
                _lastError = msg;
            }
        }

        // Plain TCP + minimal HTTP instead of HttpListener: Mono's HttpListener binds "localhost" to one
        // address (::1 here) and rejects requests whose Host header doesn't match that address's prefix,
        // so a browser connecting over 127.0.0.1 with "Host: localhost" got "Bad Request (Invalid host)".
        private void StartServer()
        {
            var port = _port.Value;
            // Loopback only: the page and API have no password, so they must not be reachable from the network.
            foreach (var a in new[] { IPAddress.Loopback, IPAddress.IPv6Loopback })
            {
                try
                {
                    var l = new TcpListener(a, port);
                    if (a.AddressFamily == AddressFamily.InterNetworkV6)
                        l.Server.SetSocketOption(SocketOptionLevel.IPv6, SocketOptionName.IPv6Only, true);
                    l.Start();
                    _listeners.Add(l);
                    new Thread(() => Accept(l)) { IsBackground = true, Name = "AchievementTracker HTTP " + a }.Start();
                }
                catch (Exception e) { Logger.LogWarning($"Could not listen on {a}:{port}: {e.Message}"); }
            }
            if (_listeners.Count > 0) Logger.LogInfo($"Achievement tracker page: http://localhost:{port}/");
            else Logger.LogError("Could not start web server on port " + port);
        }

        private void Accept(TcpListener l)
        {
            var warned = false;
            while (!_stopping)
            {
                TcpClient c;
                try { c = l.AcceptTcpClient(); }
                catch (Exception e)
                {
                    // Stop() makes the pending accept throw. Anything else is a hiccup: keep serving.
                    if (_stopping) return;
                    if (!warned) Logger.LogWarning("HTTP accept: " + e.Message);
                    warned = true;
                    Thread.Sleep(500);
                    continue;
                }
                if (Interlocked.Increment(ref _activeClients) > MaxClients)
                {
                    Interlocked.Decrement(ref _activeClients);
                    c.Close();
                    continue;
                }
                ThreadPool.QueueUserWorkItem(_ =>
                {
                    try { ServeClient(c); }
                    finally { Interlocked.Decrement(ref _activeClients); }
                });
            }
        }

        private void ServeClient(TcpClient client)
        {
            using (client)
            {
                try
                {
                    client.ReceiveTimeout = 5000;
                    client.SendTimeout = 5000;
                    var stream = client.GetStream();
                    var head = ReadHead(stream);
                    if (head == null) return;
                    if (!Http.Target(head, out var path, out var query)) { Write(stream, 400, "text/plain", Encoding.UTF8.GetBytes("Bad request")); return; }
                    if (!Http.IsAllowedRequest(head)) { Write(stream, 403, "text/plain", Encoding.UTF8.GetBytes("Forbidden")); return; }
                    int code; string type; byte[] body;
                    try { Respond(path, query, out code, out type, out body); }
                    catch (Exception e)
                    {
                        Logger.LogWarning("HTTP " + path + ": " + e.Message);
                        code = 500; type = "text/plain"; body = Encoding.UTF8.GetBytes("Internal error");
                    }
                    Write(stream, code, type, body);
                }
                // The browser closed the connection or timed out mid-request: nothing to answer.
                catch (IOException) { }
                catch (SocketException) { }
                catch (ObjectDisposedException) { }
                catch (Exception e) { Logger.LogWarning("HTTP client: " + e.Message); }
            }
        }

        private static string ReadHead(NetworkStream s)
        {
            var buf = new byte[8192];
            var n = 0;
            // ReceiveTimeout bounds each read; this bounds the whole head, so a client trickling bytes can't hold the thread.
            var deadline = DateTime.UtcNow.AddSeconds(10);
            while (n < buf.Length)
            {
                var r = s.Read(buf, n, buf.Length - n);
                if (r <= 0 || DateTime.UtcNow > deadline) return null;
                n += r;
                for (var i = Math.Max(0, n - r - 3); i + 3 < n; i++)
                    if (buf[i] == '\r' && buf[i + 1] == '\n' && buf[i + 2] == '\r' && buf[i + 3] == '\n')
                        return Encoding.ASCII.GetString(buf, 0, i + 2);
            }
            return null;
        }

        private static void Write(NetworkStream s, int code, string type, byte[] body)
        {
            var reason = code switch
            {
                200 => "OK", 400 => "Bad Request", 403 => "Forbidden", 404 => "Not Found", 503 => "Service Unavailable", _ => "Error"
            };
            if (!type.Contains("charset") && (type.StartsWith("text") || type == "application/json")) type += "; charset=utf-8";
            var h = Encoding.ASCII.GetBytes(
                $"HTTP/1.1 {code} {reason}\r\nContent-Type: {type}\r\nContent-Length: {body.Length}\r\n" +
                "Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n");
            s.Write(h, 0, h.Length);
            s.Write(body, 0, body.Length);
            s.Flush();
        }

        private void Respond(string path, string query, out int code, out string type, out byte[] body)
        {
            code = 200; type = "application/json"; body = null;
            string text = null;

            if (path == "/api/host")
            {
                var m = _module;
                text = "{\"module\":" + (m != null ? "true" : "false") +
                    ",\"name\":" + Http.JsonString(m?.Name ?? "") +
                    ",\"error\":" + Http.JsonString(_lastError) + "}";
            }
            else if (path.StartsWith("/api/"))
            {
                var m = _module;
                DevRespond(path, ref text);
                text ??= m?.Handle(path, query);
                if (text == null)
                {
                    code = m == null ? 503 : 404;
                    text = "{\"error\":" + Http.JsonString(m == null ? "module not loaded: " + _lastError : "unknown endpoint") + "}";
                }
            }
            else
            {
                // Static files, read from disk on every request so page edits show up on refresh.
                var full = Http.StaticFile(WebRoot, path);
                if (full == null || !File.Exists(full)) { code = 404; type = "text/plain"; text = "Not found"; }
                else { type = Http.ContentType(full); body = File.ReadAllBytes(full); }
            }
            body ??= Encoding.UTF8.GetBytes(text);
        }

        private void OnDestroy()
        {
            _stopping = true;
            foreach (var l in _listeners) { try { l.Stop(); } catch (Exception e) { Logger.LogWarning("Stop listener: " + e.Message); } }
            _listeners.Clear();
            try { _module?.Dispose(); } catch (Exception e) { Logger.LogWarning("Module dispose: " + e.Message); }
        }
    }
}
