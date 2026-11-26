using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows.Forms;
using System.Web.Script.Serialization;

internal static class TayoChecker {
    private static readonly IDictionary<string,string> Known =
        new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase) {
            {"Cluely","Cluely"}, {"Interview Coder","Interview Coder"},
            {"ParakeetAI","ParakeetAI"}, {"Final Round AI","Final Round AI"}, {"LockedIn AI","LockedIn AI"}
        };

    internal static string[] Match(IEnumerable<string> names) {
        return names.Where(n => Known.ContainsKey(n)).Select(n => Known[n]).Distinct().OrderBy(s => s).ToArray();
    }

    private static string[] ReadMatches() {
        var names = new List<string>();
        foreach (var process in Process.GetProcesses()) {
            using (process) {
                try { names.Add(process.ProcessName); }
                catch (InvalidOperationException) { /* An application exited during the check. */ }
            }
        }
        return Match(names);
    }

    private static string Report(string at, string[] matches, Observations values) {
        var fields = new Dictionary<string, object> {{"schema","tayo.checker.v1"}, {"platform","Windows"}, {"at",at}, {"matches",matches}};
        if (values != null) fields.Add("observations", values);
        return new JavaScriptSerializer().Serialize(fields);
    }

    private static bool SelfTest() {
        var found = Match(new [] {"Example editor", "cluely", "CLUELY", "Interview Coder"});
        var inputs = new [] {"Fixture personal microphone", "CABLE Output (VB-Audio Virtual"};
        var values = new Observations {
            protectedWindows = Observations.CountProtected(new uint?[] {0,1,0x11,null}),
            virtualInputPresent = Observations.KnownVirtualInput(inputs)
        };
        string json = Report("2026-01-01T00:00:00Z", found, values);
        return found.SequenceEqual(new [] {"Cluely","Interview Coder"}) && Match(new [] {"Helper"}).Length == 0 &&
            values.protectedWindows == 2 && values.virtualInputPresent == true &&
            Observations.CountProtected(new uint?[]{null}) == null && Observations.CountProtected(new uint?[]{0}) == 0 &&
            Observations.KnownVirtualInput(new string[]{"Fixture microphone",null}) == null &&
            Observations.KnownVirtualInput(new string[]{"Fixture microphone"}) == false &&
            json.Contains("\"protectedWindows\":2") && json.Contains("\"virtualInputPresent\":true") &&
            !inputs.Any(json.Contains) && !json.Contains("Example editor") &&
            !Report("", found, null).Contains("observations") && Report("",found,new Observations()).Contains("\"virtualInputPresent\":null");
    }

    [STAThread]
    public static int Main(string[] args) {
        if (args.Length == 1 && args[0] == "--self-test") {
            return SelfTest() ? 0 : 1;
        }
        Application.EnableVisualStyles();
        using (var window = new Form {Text="Tayo | InterviewShield", ClientSize=new Size(600,420), StartPosition=FormStartPosition.CenterScreen, Font=new Font("Segoe UI",10)}) {
            var title = new Label {Text="Interview preflight", AutoSize=true, Location=new Point(22,18),Font=new Font("Georgia",22)};
            var detail = new Label {Text="Every 10 seconds, check running app names against the Tayo list. Your local report contains matched list entries, platform and scan time. Choose when to export and share it.", Bounds=new Rectangle(25,70,550,65)};
            var extra = new CheckBox {Text="Include window and audio observations", Bounds=new Rectangle(25,142,550,27)};
            var limits = new Label {Text="Export the count of visible windows confirmed capture-restricted by Windows and whether a listed virtual audio input is available. Windows exposes only some windows and can shorten input names. Unavailable values appear as unknown. These observations are for human review. No window titles, device names or media are exported.", Bounds=new Rectangle(25,177,550,101)};
            var result = new Label {Text="Waiting for your consent.", Bounds=new Rectangle(25,291,550,66)};
            var start = new Button {Text="Agree and check", Bounds=new Rectangle(25,361,170,41)};
            var save = new Button {Text="Export report", Enabled=false, Bounds=new Rectangle(210,361,130,41)};
            var timer = new Timer {Interval=10000};
            string report = null;
            Action refresh = () => {
                try {
                    var matches=ReadMatches();
                    var now=DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ");
                    var values=extra.Checked ? Observations.Read() : null;
                    report=Report(now,matches,values);
                    result.Text=DateTime.Now.ToShortTimeString()+"   "+(matches.Length==0 ? "No listed app names matched." : "Please review: "+string.Join(", ",matches));
                    if (values != null) result.Text += Environment.NewLine+"Confirmed protected windows: "+(values.protectedWindows.HasValue ? values.protectedWindows.ToString() : "unknown")+"   Virtual input: "+(values.virtualInputPresent.HasValue ? (values.virtualInputPresent.Value ? "detected" : "no listed match") : "unknown");
                    save.Enabled=true;
                } catch {report=null; save.Enabled=false; result.Text="The check could not read app names on this device.";}
            };
            start.Click += (s,e) => {
                if(timer.Enabled) {timer.Stop(); report=null; save.Enabled=false; extra.Enabled=true; result.Text="Check stopped."; start.Text="Agree and check";}
                else {extra.Enabled=false; refresh(); timer.Start(); start.Text="Stop checking";}
            };
            timer.Tick += (s,e) => refresh();
            save.Click += (s,e) => {
                using(var dialog=new SaveFileDialog {Filter="Tayo report (*.json)|*.json",FileName="tayo-preflight.json"}) {
                    if(dialog.ShowDialog()==DialogResult.OK && report!=null) {
                        try {File.WriteAllText(dialog.FileName,report,new UTF8Encoding(false));} catch(IOException) {MessageBox.Show("Choose a writable location.");}
                    }
                }
            };
            window.Controls.AddRange(new Control[]{title,detail,extra,limits,result,start,save});
            window.FormClosed += (s,e) => timer.Dispose();
            Application.Run(window);
        }
        return 0;
    }
}
