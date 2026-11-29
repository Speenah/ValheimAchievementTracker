// Records need this marker type, which only .NET 5 and later include. The game runs .NET Framework 4.x
// (Unity's Mono), so declare it here; the compiler only looks it up by name.
// ReSharper disable once CheckNamespace
namespace System.Runtime.CompilerServices
{
    internal static class IsExternalInit;
}
