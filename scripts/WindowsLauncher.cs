using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;

[assembly: AssemblyTitle("TSMusicBot")]
[assembly: AssemblyProduct("TSMusicBot")]

internal static class WindowsLauncher
{
    const string Marker = ".tsmusicbot-build";

    // Files in a newly extracted build can briefly be held open on Windows.
    static void MoveBuild(string source, string destination)
    {
        for (int attempt = 0; ; attempt++)
        {
            try { Directory.Move(source, destination); return; }
            catch (UnauthorizedAccessException)
            {
                if (attempt >= 10 || Directory.Exists(destination)) throw;
            }
            catch (IOException ex)
            {
                int code = ex.HResult & 0xffff;
                if (attempt >= 10 || (code != 5 && code != 32 && code != 33)) throw;
            }
            System.Threading.Thread.Sleep(400);
        }
    }

    static void Deploy(string home, string app)
    {
        var assembly = Assembly.GetExecutingAssembly();
        string build = assembly.ManifestModule.ModuleVersionId.ToString();
        string marker = Path.Combine(app, Marker);
        if (Directory.Exists(app) && !File.Exists(marker))
            throw new IOException("目录内存在其他文件，无法自动更新：" + app);
        if (File.Exists(marker) && File.ReadAllText(marker) == build &&
            File.Exists(Path.Combine(app, "node.exe")) &&
            File.Exists(Path.Combine(app, @"node_modules\ffmpeg-static\ffmpeg.exe")) &&
            File.Exists(Path.Combine(app, @"node_modules\better-sqlite3\build\Release\better_sqlite3.node")) &&
            File.Exists(Path.Combine(app, @"dist\index.js")) &&
            File.Exists(Path.Combine(app, @"web\dist\index.html")))
            return;

        Console.WriteLine("正在解压运行环境，首次部署或更新可能需要一点时间…");
        string stage = Path.Combine(home, "new-" + Guid.NewGuid().ToString("N"));
        string backup = Path.Combine(home, "old-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(stage);
        try
        {
            using (var stream = assembly.GetManifestResourceStream("payload.zip"))
            using (var archive = new ZipArchive(stream, ZipArchiveMode.Read, false, Encoding.UTF8))
                archive.ExtractToDirectory(stage);
            File.WriteAllText(Path.Combine(stage, Marker), build);

            // Keep the last working build until the new one is fully extracted.
            if (Directory.Exists(app)) MoveBuild(app, backup);
            try { MoveBuild(stage, app); }
            catch
            {
                if (Directory.Exists(backup)) MoveBuild(backup, app);
                throw;
            }
            if (Directory.Exists(backup)) RemoveTemporaryDirectory(backup);
        }
        finally
        {
            if (Directory.Exists(stage)) RemoveTemporaryDirectory(stage);
        }
        Console.WriteLine("部署完成。");
    }

    static void RemoveTemporaryDirectory(string path)
    {
        try { Directory.Delete(path, true); }
        catch (IOException) { Console.WriteLine("请稍后手动清理 " + path); }
        catch (UnauthorizedAccessException) { Console.WriteLine("请稍后手动清理 " + path); }
    }

    static int Run(string[] args)
    {
        if (args.Length > 1 || (args.Length == 1 && args[0] != "--install-only" && args[0] != "--no-browser"))
            throw new ArgumentException("用法：TSMusicBot.exe [--install-only | --no-browser]");

        // Shortcuts and terminals can start in an unrelated, read-only directory.
        Directory.SetCurrentDirectory(AppDomain.CurrentDomain.BaseDirectory);
        string home = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "TSMusicBot");
        string app = Path.Combine(home, "app");
        Console.WriteLine("TSMusicBot  |  配置与数据目录：" + home);
        Directory.CreateDirectory(home);
        FileStream instance;
        try { instance = File.Open(Path.Combine(home, ".lock"), FileMode.OpenOrCreate, FileAccess.Write, FileShare.None); }
        catch (IOException ex)
        {
            throw new IOException("无法锁定目录，请检查是否已经启动了 TSMusicBot。" + ex.Message);
        }

        using (instance)
        {
            Deploy(home, app);
            if (args.Length == 1 && args[0] == "--install-only") return 0;
            Console.WriteLine("正在启动服务，请保持此窗口开启。");
            var start = new ProcessStartInfo(Path.Combine(app, "node.exe"),
                @"dist\index.js" + (args.Length == 0 ? " --open-browser" : ""));
            start.UseShellExecute = false;
            start.WorkingDirectory = app;
            start.EnvironmentVariables["TSMUSICBOT_HOME"] = home;
            // Keep the music API token and playback scratch files inside this writable instance.
            string temp = Directory.CreateDirectory(Path.Combine(home, "tmp")).FullName;
            start.EnvironmentVariables["TEMP"] = temp;
            start.EnvironmentVariables["TMP"] = temp;
            start.EnvironmentVariables["PATH"] = Path.Combine(app, @"node_modules\ffmpeg-static")
                + ";" + Path.Combine(Environment.SystemDirectory, @"WindowsPowerShell\v1.0")
                + ";" + start.EnvironmentVariables["PATH"];
            // Both processes receive Ctrl+C. Let Node close its database before exiting.
            Console.CancelKeyPress += (sender, e) => { e.Cancel = true; };
            using (var bot = Process.Start(start))
            {
                bot.WaitForExit();
                return bot.ExitCode;
            }
        }
    }

    static int Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        int result;
        try { result = Run(args); }
        catch (Exception ex)
        {
            Console.Error.WriteLine("部署或启动失败：" + ex.Message);
            if (args.Length > 0) Console.Error.WriteLine(ex.StackTrace);
            result = 1;
        }
        if (result != 0 && args.Length == 0 && !Console.IsInputRedirected)
        {
            Console.WriteLine("请查看上方错误信息，按回车键退出。");
            Console.ReadLine();
        }
        return result;
    }
}
