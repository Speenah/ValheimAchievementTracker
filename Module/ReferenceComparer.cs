using System.Collections.Generic;
using System.Runtime.CompilerServices;

namespace AchievementTracker
{
    // Compares objects by identity, ignoring any Equals/GetHashCode overrides.
    // .NET has ReferenceEqualityComparer for this, but the game's Mono runtime predates it.
    internal sealed class ReferenceComparer : IEqualityComparer<object>
    {
        public static readonly ReferenceComparer Instance = new();

        private ReferenceComparer() { }

        bool IEqualityComparer<object>.Equals(object a, object b) => ReferenceEquals(a, b);
        int IEqualityComparer<object>.GetHashCode(object o) => RuntimeHelpers.GetHashCode(o);
    }
}
