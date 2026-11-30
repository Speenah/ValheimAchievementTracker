// The web server's request parsing and checks, kept apart from HostPlugin so they can be tested without Unity.
using System;
using System.IO;
using System.Net;
using System.Text;

namespace AchievementTracker
{
    internal static class Http
    {
        // The path and query of a request head's request line ("GET /api/state?x HTTP/1.1"), or false if it has none.
        // An absolute target ("http://localhost:8787/api/state") is cut to its path.
        public static bool Target(string head, out string path, out string query)
        {
            path = query = null;
            var eol = head.IndexOf('\r');
            var parts = (eol < 0 ? head : head.Substring(0, eol)).Split(' ');
            if (parts.Length < 2) return false;
            var target = parts[1];
            if (target.StartsWith("http://", StringComparison.Ordinal) || target.StartsWith("https://", StringComparison.Ordinal))
            {
                var s = target.IndexOf('/', target.IndexOf("//", StringComparison.Ordinal) + 2);
                target = s < 0 ? "/" : target.Substring(s);
            }
            var q = target.IndexOf('?');
            path = q < 0 ? target : target.Substring(0, q);
            query = q < 0 ? "" : target.Substring(q);
            return true;
        }

        // Refuse other sites' pages: a DNS-rebinding page arrives with its own domain in Host,
        // and a cross-site request (Sec-Fetch-Site) could read state or trigger a rebuild.
        // A link on another site (a mod page) is a cross-site request too, so opening the page that way is let through.
        public static bool IsAllowedRequest(string head) =>
            IsAllowedHost(Header(head, "Host")) &&
            (Header(head, "Sec-Fetch-Site") is not ("cross-site" or "same-site") || IsPageNavigation(head));

        // A GET that opens a page in a tab: the browser sends Mode navigate and Dest document only for that, never for fetch().
        // The other site can't read what it opened, and the page's own API calls are same-origin.
        // The API stays refused (a link to /api/reload would trigger a rebuild), and so does a frame (Dest iframe), against clickjacking.
        private static bool IsPageNavigation(string head) =>
            head.StartsWith("GET ", StringComparison.Ordinal) &&
            Header(head, "Sec-Fetch-Mode") == "navigate" && Header(head, "Sec-Fetch-Dest") == "document" &&
            Target(head, out var path, out _) && !path.StartsWith("/api/", StringComparison.Ordinal);

        // The file a URL path names inside root, or null if it points outside root (or isn't a valid path).
        public static string StaticFile(string root, string urlPath)
        {
            var rel = urlPath == "/" ? "index.html" : Uri.UnescapeDataString(urlPath.TrimStart('/'));
            // ':' would allow a drive ("C:/...") or an NTFS stream ("index.html::$DATA").
            if (rel.Length == 0 || rel.IndexOf(':') >= 0 || rel.IndexOf('\0') >= 0) return null;
            try
            {
                // The trailing separator matters: without it a sibling folder like "web-old" passes the prefix check.
                var dir = Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + Path.DirectorySeparatorChar;
                var full = Path.GetFullPath(Path.Combine(dir, rel));
                return full.StartsWith(dir, StringComparison.OrdinalIgnoreCase) ? full : null;
            }
            catch (ArgumentException) { return null; }
            catch (NotSupportedException) { return null; }
            catch (PathTooLongException) { return null; }
        }

        // A header's value from the request head, or null.
        public static string Header(string head, string name)
        {
            foreach (var line in head.Split(["\r\n"], StringSplitOptions.None))
            {
                var c = line.IndexOf(':');
                if (c == name.Length && string.Compare(line, 0, name, 0, c, StringComparison.OrdinalIgnoreCase) == 0)
                    return line.Substring(c + 1).Trim();
            }
            return null;
        }

        // Whether the Host header names this machine. A DNS-rebinding page sends its own domain name here,
        // so only localhost and IP literals pass. No Host at all is a non-browser client.
        public static bool IsAllowedHost(string host)
        {
            if (string.IsNullOrEmpty(host)) return true;
            string name;
            if (host[0] == '[')
            {
                var e = host.IndexOf(']');
                if (e < 0) return false;
                name = host.Substring(1, e - 1);
            }
            else
            {
                var c = host.LastIndexOf(':');
                name = c < 0 ? host : host.Substring(0, c);
            }
            name = name.TrimEnd('.');
            if (IPAddress.TryParse(name, out _)) return true;
            return name.Equals("localhost", StringComparison.OrdinalIgnoreCase) || name.EndsWith(".localhost", StringComparison.OrdinalIgnoreCase);
        }

        public static string ContentType(string file)
        {
            switch (Path.GetExtension(file).ToLowerInvariant())
            {
                case ".html": return "text/html; charset=utf-8";
                case ".js": return "text/javascript; charset=utf-8";
                case ".css": return "text/css; charset=utf-8";
                case ".json": return "application/json";
                case ".png": return "image/png";
                case ".svg": return "image/svg+xml";
                default: return "application/octet-stream";
            }
        }

        public static string JsonString(string s)
        {
            if (s == null) return "null";
            var sb = new StringBuilder("\"");
            foreach (var c in s)
            {
                if (c == '"' || c == '\\') sb.Append('\\').Append(c);
                else if (c < ' ') sb.Append("\\u").Append(((int)c).ToString("x4"));
                else sb.Append(c);
            }
            return sb.Append('"').ToString();
        }
    }
}
