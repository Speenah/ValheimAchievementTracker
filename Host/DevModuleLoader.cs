#if DEBUG
using System;
using System.IO;
using System.Reflection;
using System.Threading;
using UnityEngine;

namespace AchievementTracker
{
    // Debug builds only: hot-reloads the module from AchievementTracker.Module.dev.bin (made by package.ps1 -Dev) in place of
    // the built-in copy, so module changes need no game restart. Release builds don't compile this file.
    public partial class HostPlugin
    {
        private const string ModuleType = "AchievementTracker.TrackerModule";
        private volatile bool _reloadRequested;
        private int _loadCount;
        private float _nextCheck;
        private DateTime _devStamp;

        private string DevModuleFile => Path.Combine(_pluginDir, "AchievementTracker.Module.dev.bin");

        private void DevAwake()
        {
            if (File.Exists(DevModuleFile)) LoadDevModule();
        }

        private void DevUpdate()
        {
            var now = Time.unscaledTime;
            if (now >= _nextCheck)
            {
                _nextCheck = now + 2f;
                try
                {
                    if (File.Exists(DevModuleFile) && File.GetLastWriteTimeUtc(DevModuleFile) != _devStamp) _reloadRequested = true;
                }
                // The file can be briefly unreadable while a build or a mod manager writes it; check again in 2 s.
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
            if (!_reloadRequested) return;
            _reloadRequested = false;
            if (File.Exists(DevModuleFile)) LoadDevModule();
        }

        private string DevRespond(string path)
        {
            if (path != "/api/reload") return null;
            _reloadRequested = true;
            return "{\"ok\":true}";
        }

        private void LoadDevModule()
        {
            var file = DevModuleFile;
            try
            {
                // Wait out a build that is still writing the file.
                Thread.Sleep(150);
                var stamp = File.GetLastWriteTimeUtc(file);
                var dll = File.ReadAllBytes(file);

                // Give every load a unique assembly name so Mono treats it as a new assembly.
                _loadCount++;
                string newName;
                using (var input = new MemoryStream(dll))
                using (var asmDef = Mono.Cecil.AssemblyDefinition.ReadAssembly(input))
                using (var output = new MemoryStream())
                {
                    newName = asmDef.Name.Name + "-" + DateTime.UtcNow.Ticks;
                    asmDef.Name.Name = newName;
                    asmDef.Write(output);
                    dll = output.ToArray();
                }
                var asm = Assembly.Load(dll);
                var type = asm.GetType(ModuleType, true);
                var inst = Activator.CreateInstance(type, Logger, _pluginDir);

                var next = new Loaded
                {
                    Tick = (Action)Delegate.CreateDelegate(typeof(Action), inst, Method(type, "Tick")),
                    Handle = (Func<string, string, string>)Delegate.CreateDelegate(typeof(Func<string, string, string>), inst, Method(type, "Handle")),
                    Dispose = (Action)Delegate.CreateDelegate(typeof(Action), inst, Method(type, "Dispose")),
                    Name = newName
                };
                var old = _module;
                _module = next;
                _devStamp = stamp;
                if (old != null) { try { old.Dispose(); } catch (Exception e) { Logger.LogWarning("Old module dispose: " + e.Message); } }
                _lastError = "";
                _lastTickError = null;
                Logger.LogInfo($"Loaded tracker module #{_loadCount} ({stamp.ToLocalTime():HH:mm:ss})");
            }
            catch (Exception e)
            {
                _lastError = "Module load failed: " + e;
                Logger.LogError(_lastError);
                // Remember the stamp anyway so a broken build isn't retried every 2 s.
                _devStamp = File.GetLastWriteTimeUtc(file);
            }
        }

        private static MethodInfo Method(Type t, string name) =>
            t.GetMethod(name) ?? throw new MissingMethodException(t.FullName, name);
    }
}
#endif
