using System.Collections.Generic;
using Xunit;

namespace AchievementTracker.Tests
{
    // The owner label on the station panel, which tells whose cooking a station credits.
    public class StationOwnersTests
    {
        private const long Me = 111, Friend = 222, Server = 999;

        private static readonly Dictionary<long, string> Names =
            StationOwners.Names([new KeyValuePair<long, string>(Me, "Speenah"), new KeyValuePair<long, string>(Friend, "Bjorn")], Server);

        [Theory]
        [InlineData(0, "nobody")]
        [InlineData(Me, "you")]  // "you", not your own name
        [InlineData(Friend, "Bjorn")]
        [InlineData(Server, "the server")]
        [InlineData(333, "unknown (333)")]
        public void LabelNamesTheOwner(long owner, string label)
        {
            Assert.Equal(label, StationOwners.Label(owner, Me, Names));
        }

        [Fact]
        public void APlayerHostingTheServerKeepsTheirName()
        {
            // On a listen server the host is a player, and their id is also the server peer's.
            var names = StationOwners.Names([new KeyValuePair<long, string>(Server, "Host")], Server);
            Assert.Equal("Host", StationOwners.Label(Server, Me, names));
        }

        [Fact]
        public void NoServerPeerAddsNoServerEntry()
        {
            var names = StationOwners.Names([], null);
            Assert.Empty(names);
            Assert.Equal("unknown (5)", StationOwners.Label(5, Me, names));
        }
    }
}
