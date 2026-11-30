using System.IO;
using Xunit;

namespace AchievementTracker.Tests
{
    // The web server's request parsing and its checks against other sites and paths outside web\.
    public class HttpTests
    {
        private static readonly string Root = Path.GetFullPath(Path.Combine(Path.DirectorySeparatorChar.ToString(), "Game", "BepInEx", "plugins", "AchievementTracker", "web"));

        private static string InRoot(string relative) => Path.Combine(Root, relative.Replace('/', Path.DirectorySeparatorChar));

        [Theory]
        [InlineData("/", "index.html")]
        [InlineData("/app.js", "app.js")]
        [InlineData("/img/a%20b.png", "img/a b.png")]
        [InlineData("/img/../app.js", "app.js")]
        public void StaticFileResolvesInsideTheWebFolder(string url, string expected)
        {
            Assert.Equal(InRoot(expected), Http.StaticFile(Root, url));
        }

        [Theory]
        [InlineData("/../AchievementTracker.dll")]
        [InlineData("/..%2fAchievementTracker.dll")]
        [InlineData("/../web-old/secret.txt")] // a sibling whose name starts with "web"
        [InlineData("/../web")]
        [InlineData("/C:/Windows/win.ini")]
        [InlineData("/index.html::$DATA")]
        [InlineData("/index.html%00.png")]
        public void StaticFileRefusesPathsOutsideTheWebFolder(string url)
        {
            Assert.Null(Http.StaticFile(Root, url));
        }

        [WindowsTheory]
        [InlineData("/..%5cAchievementTracker.dll")]
        [InlineData("/%5c%5cserver%5cshare%5cx")] // a UNC path
        public void StaticFileRefusesBackslashPathsOutsideTheWebFolder(string url)
        {
            Assert.Null(Http.StaticFile(Root, url));
        }

        [Fact]
        public void StaticFileAcceptsARootWithATrailingSeparator()
        {
            Assert.Equal(InRoot("app.js"), Http.StaticFile(Root + Path.DirectorySeparatorChar, "/app.js"));
        }

        [Theory]
        [InlineData("GET /api/state HTTP/1.1\r\nHost: localhost\r\n", "/api/state", "")]
        [InlineData("GET /api/state?t=1 HTTP/1.1\r\n", "/api/state", "?t=1")]
        [InlineData("GET http://localhost:8787/api/host?x HTTP/1.1\r\n", "/api/host", "?x")]
        [InlineData("GET http://localhost:8787 HTTP/1.1\r\n", "/", "")]
        [InlineData("GET /", "/", "")]
        public void TargetSplitsPathAndQuery(string head, string path, string query)
        {
            Assert.True(Http.Target(head, out var p, out var q));
            Assert.Equal(path, p);
            Assert.Equal(query, q);
        }

        [Theory]
        [InlineData("")]
        [InlineData("GARBAGE\r\nHost: localhost\r\n")]
        public void TargetRejectsARequestLineWithoutATarget(string head)
        {
            Assert.False(Http.Target(head, out _, out _));
        }

        [Theory]
        [InlineData("localhost", true)]
        [InlineData("localhost:8787", true)]
        [InlineData("LOCALHOST.:8787", true)]
        [InlineData("app.localhost:8787", true)]
        [InlineData("127.0.0.1:8787", true)]
        [InlineData("[::1]:8787", true)]
        [InlineData("[::1", false)]
        [InlineData("evil.example:8787", false)]  // DNS rebinding: the attacker's name, resolving to 127.0.0.1
        [InlineData("localhost.evil.example", false)]
        [InlineData("notlocalhost", false)]
        [InlineData(null, true)]                  // no Host header: not a browser
        public void IsAllowedHostOnlyAcceptsThisMachinesNames(string host, bool allowed)
        {
            Assert.Equal(allowed, Http.IsAllowedHost(host));
        }

        [Theory]
        [InlineData("Sec-Fetch-Site: same-origin\r\n", true)]
        [InlineData("Sec-Fetch-Site: none\r\n", true)]  // typed into the address bar
        [InlineData("", true)]                          // older browsers and tools send none
        [InlineData("Sec-Fetch-Site: cross-site\r\n", false)]
        [InlineData("Sec-Fetch-Site: same-site\r\n", false)]  // another port on localhost is another app
        [InlineData("sec-fetch-site:   cross-site  \r\n", false)]
        public void IsAllowedRequestRefusesOtherSites(string fetchSite, bool allowed)
        {
            Assert.Equal(allowed, Http.IsAllowedRequest("GET /api/state HTTP/1.1\r\nHost: localhost:8787\r\n" + fetchSite));
        }

        // Clicking a link to the page on a mod site: what Chrome and Firefox send for it.
        private const string LinkClick = "Sec-Fetch-Site: cross-site\r\nSec-Fetch-Mode: navigate\r\nSec-Fetch-Dest: document\r\n";

        [Theory]
        [InlineData("GET / HTTP/1.1")]
        [InlineData("GET /index.html HTTP/1.1")]
        [InlineData("GET /?tab=biome HTTP/1.1")]
        public void IsAllowedRequestOpensThePageFromAnotherSitesLink(string requestLine)
        {
            Assert.True(Http.IsAllowedRequest(requestLine + "\r\nHost: localhost:8787\r\n" + LinkClick));
        }

        [Theory]
        [InlineData("GET /api/reload HTTP/1.1", LinkClick)]  // a link must not trigger a rebuild
        [InlineData("GET /api/state HTTP/1.1", LinkClick)]
        [InlineData("POST / HTTP/1.1", LinkClick)]           // a form posted from the other site
        [InlineData("GET / HTTP/1.1", "Sec-Fetch-Site: cross-site\r\nSec-Fetch-Mode: navigate\r\nSec-Fetch-Dest: iframe\r\n")]
        [InlineData("GET / HTTP/1.1", "Sec-Fetch-Site: cross-site\r\nSec-Fetch-Mode: no-cors\r\nSec-Fetch-Dest: script\r\n")]
        [InlineData("GET / HTTP/1.1", "Sec-Fetch-Site: cross-site\r\nSec-Fetch-Mode: cors\r\nSec-Fetch-Dest: empty\r\n")]  // fetch()
        public void IsAllowedRequestRefusesOtherSitesBeyondOpeningThePage(string requestLine, string fetchHeaders)
        {
            Assert.False(Http.IsAllowedRequest(requestLine + "\r\nHost: localhost:8787\r\n" + fetchHeaders));
        }

        [Fact]
        public void IsAllowedRequestRefusesALinkClickWithAForeignHost()
        {
            Assert.False(Http.IsAllowedRequest("GET / HTTP/1.1\r\nHost: evil.example\r\n" + LinkClick));
        }

        [Fact]
        public void IsAllowedRequestRefusesAForeignHost()
        {
            Assert.False(Http.IsAllowedRequest("GET / HTTP/1.1\r\nHost: evil.example\r\nSec-Fetch-Site: none\r\n"));
        }

        [Fact]
        public void HeaderMatchesTheWholeNameIgnoringCase()
        {
            const string head = "GET / HTTP/1.1\r\nX-Host: wrong\r\nhost: right:1\r\n";
            Assert.Equal("right:1", Http.Header(head, "Host"));
            Assert.Null(Http.Header(head, "Origin"));
        }

        [Theory]
        [InlineData(null, "null")]
        [InlineData("", "\"\"")]
        [InlineData("say \"hi\"", "\"say \\\"hi\\\"\"")]
        [InlineData(@"C:\path", "\"C:\\\\path\"")]
        [InlineData("line\nbreak\t", "\"line\\u000abreak\\u0009\"")]
        public void JsonStringEscapesQuotesBackslashesAndControls(string s, string json)
        {
            Assert.Equal(json, Http.JsonString(s));
        }

        [Theory]
        [InlineData("index.html", "text/html; charset=utf-8")]
        [InlineData("APP.JS", "text/javascript; charset=utf-8")]
        [InlineData("x.svg", "image/svg+xml")]
        [InlineData("notes.txt", "application/octet-stream")]
        public void ContentTypeFollowsTheExtension(string file, string type)
        {
            Assert.Equal(type, Http.ContentType(file));
        }
    }
}
