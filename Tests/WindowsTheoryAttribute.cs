using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using Xunit;

namespace AchievementTracker.Tests
{
    // For tests of Windows path rules (backslashes, UNC paths), which other platforms' Path doesn't follow.
    public sealed class WindowsTheoryAttribute : TheoryAttribute
    {
        public WindowsTheoryAttribute([CallerFilePath] string sourceFilePath = null, [CallerLineNumber] int sourceLineNumber = -1)
            : base(sourceFilePath, sourceLineNumber)
        {
            if (!RuntimeInformation.IsOSPlatform(OSPlatform.Windows)) Skip = "Windows path rules";
        }
    }
}
