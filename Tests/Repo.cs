using System;
using System.IO;

namespace AchievementTracker.Tests
{
    // Files from the repository, found by walking up from the test assembly to the solution file.
    internal static class Repo
    {
        private static string _root;

        public static string Root
        {
            get
            {
                if (_root != null) return _root;
                // Not Assembly.Location: xUnit runs a shadow copy from a temp folder.
                var dir = AppDomain.CurrentDomain.BaseDirectory;
                while (dir != null && !File.Exists(Path.Combine(dir, "AchievementTracker.sln"))) dir = Path.GetDirectoryName(dir);
                return _root = dir ?? throw new FileNotFoundException("AchievementTracker.sln not found above the test assembly");
            }
        }

        public static string Read(string relative) => File.ReadAllText(Path.Combine(Root, relative));
    }
}
