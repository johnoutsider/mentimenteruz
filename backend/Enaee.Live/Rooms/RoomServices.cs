using System.Collections.Concurrent;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Enaee.Live.Data;
using Enaee.Live.Services;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace Enaee.Live.Rooms;

/// <summary>Slayd mazmuni (DeckSlide.Data ichida JSON bo'lib saqlanadi). Qaysi maydon ishlatilishi slayd turiga bog'liq.</summary>
public sealed record SlideData(
    string? Title = null,
    string? Body = null,
    string? Image = null,
    string[]? Options = null,
    int? Correct = null,
    string[]? Labels = null,
    int? MaxWords = null,
    // «To'q ko'k» dizayn (so'rovnoma, viktorina, taqsimot): yuqori yozuv, katta yozuv(lar), variant ikonkalari.
    string? Theme = null,
    string? Kicker = null,
    string[]? Banner = null,
    string[]? Icons = null,
    // Matn slaydida: boshqa (masalan, anonim) taqdimotning 6 xonali kodi — QR va havola chiqadi.
    string? Join = null,
    // Rasm slaydida: qismlar navbat bilan chiqadigan animatsiya.
    SlideAnim? Anim = null,
    // Rasm slaydida: tashqi topshiriq havolasi (https). Mustaqil ko'rishda QR o'rniga tugma chiqadi; LinkBox — tugma joyi [x, y, w, h] foizda.
    string? Link = null,
    double[]? LinkBox = null,
    // Tugma yozuvi: bo'lsa — QR o'rnini yopadigan tugmali panel; bo'lmasa — rasm ustidagi ko'rinmas bosiladigan joy (masalan, sayt manzili).
    string? LinkLabel = null,
    // Tugmali panel oq fonda (oq kartadagi QR o'rnini yopish uchun).
    bool? LinkLight = null);

/// <summary>Rasm slaydi animatsiyasi: rasmning to'g'ri to'rtburchak qismlari (foizda) belgilangan vaqtda chiqadi.</summary>
/// <param name="Bg">Slayd foni rangi (qism chiqquncha o'rnini yopib turadi).</param>
/// <param name="Base">Rasmning qolgan qismi qanday chiqadi: null — sekin ochiladi, "wipe" — chapdan o'ngga, "none" — darhol.</param>
/// <param name="Flows">Yo'l bo'ylab to'xtovsiz oqib turadigan yorug' nuqtalar.</param>
/// <param name="Rings">Belgilangan nuqtadan kengayib so'nadigan halqalar.</param>
/// <param name="Sparks">Bo'sh joylarda miltillab turadigan mayda nuqtalar (hududlar).</param>
public sealed record SlideAnim(string? Bg = null, string? Base = null, SlideAnimPart[]? Parts = null,
    SlideAnimFlow[]? Flows = null, SlideAnimRing[]? Rings = null, SlideAnimSpark[]? Sparks = null);

/// <param name="P">Yo'l nuqtalari foizda: x0, y0, x1, y1, …; Q = "o" bo'lsa markaz va radius (x, y, r — kenglik foizida).</param>
/// <param name="Q">Yo'l shakli: null — siniq chiziq, "x"/"y" — gorizontal/vertikal urinmali silliq egri, "o" — aylana.</param>
/// <param name="At">Boshlanish vaqti, soniyada.</param>
/// <param name="D">Yo'lni bosib o'tish vaqti, soniyada.</param>
/// <param name="N">Yo'ldagi nuqtalar soni.</param>
/// <param name="S">Nuqta diametri, kenglik foizida.</param>
/// <param name="Rev">Aylana bo'ylab teskari yo'nalish.</param>
public sealed record SlideAnimFlow(double[]? P = null, string? Q = null, double At = 0, double D = 0, int N = 0, string? C = null, double S = 0, bool? Rev = null);

/// <param name="R">Halqaning boshlang'ich radiusi, kenglik foizida.</param>
public sealed record SlideAnimRing(double X = 0, double Y = 0, double R = 0, double At = 0, string? C = null, double D = 0);

public sealed record SlideAnimSpark(double X = 0, double Y = 0, double W = 0, double H = 0, int N = 0, double At = 0);

/// <param name="Fx">Effekt nomi (SlideKinds.AnimFx).</param>
/// <param name="At">Boshlanish vaqti, soniyada.</param>
/// <param name="R">Doira shaklidagi qism.</param>
/// <param name="C">Qism ostidagi fon rangi (slayd fonidan farq qilsa).</param>
public sealed record SlideAnimPart(double X = 0, double Y = 0, double W = 0, double H = 0, string? Fx = null, double At = 0, bool? R = null, string? C = null);

public static partial class SlideKinds
{
    public const string Image = "image";
    public const string Text = "text";
    public const string Poll = "poll";
    public const string Quiz = "quiz";
    public const string Scale = "scale";
    public const string WordCloud = "wordcloud";
    public const string Qa = "qa";
    public const string Open = "open";
    /// <summary>Taqsimot: ishtirokchi 100% ni variantlar orasida bo'ladi; ekranda o'rtacha ulushlar.</summary>
    public const string Split = "split";
    public const int SplitMaxOptions = 12;

    public static readonly HashSet<string> All = [Image, Text, Poll, Quiz, Scale, WordCloud, Qa, Open, Split];

    /// <summary>Taqsimotdagi «Boshqa» yo'nalishi (nomi shu so'z bilan boshlanadi): ishtirokchi nimani nazarda tutganini yozadi. Yo'q bo'lsa -1.</summary>
    public static int OtherIndex(string[]? options) =>
        Array.FindIndex(options ?? [], o => OtherName().IsMatch(o.TrimStart()));

    [GeneratedRegex(@"^(bo[sş]h?qa|бошқа|другое|other)(\W|$)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex OtherName();

    /// <summary>Ikonka nomi: public/room-icons ichidagi «yo'nalish/nom».</summary>
    [GeneratedRegex(@"^[a-z0-9-]{1,40}/[a-z0-9-]{1,40}$")]
    private static partial Regex IconName();

    /// <summary>Rasm slaydi qismlari uchun effektlar: paydo bo'lish, to'rt tomondan kirish, kattalashish, xiralikdan tiniqlashish, ochilish (chapdan, pastdan, yuqoridan), ta'kid.</summary>
    public static readonly HashSet<string> AnimFx = ["fade", "up", "down", "left", "right", "zoom", "blur", "wipe", "wipeup", "wipedown", "pulse"];
    public const int AnimMaxParts = 40;
    public const int AnimMaxFlows = 32;
    public const int AnimMaxRings = 12;
    public const int AnimMaxSparks = 6;

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex HexColor();

    private static SlideAnim? NormalizeAnim(SlideAnim? a)
    {
        if (a?.Parts is not { Length: > 0 } src) return null;
        static double Num(double v, double min, double max) => double.IsFinite(v) ? Math.Round(Math.Clamp(v, min, max), 2) : min;
        static string? Color(string? c) => c is not null && HexColor().IsMatch(c) ? c.ToLowerInvariant() : null;
        var parts = src.Where(p => p is not null).Take(AnimMaxParts).Select(p =>
        {
            var x = Num(p.X, 0, 99);
            var y = Num(p.Y, 0, 99);
            return new SlideAnimPart(x, y, Num(p.W, 0.5, 100 - x), Num(p.H, 0.5, 100 - y),
                AnimFx.Contains(p.Fx ?? "") ? p.Fx : "fade", Num(p.At, 0, 20), p.R == true ? true : null, Color(p.C));
        }).ToArray();
        var flows = (a.Flows ?? []).Where(f => f?.P is not null).Take(AnimMaxFlows).Select(f =>
        {
            var orbit = f.Q == "o";
            // Aylana: markaz va radius; boshqa shakllar: kamida ikki nuqta (16 tagacha).
            var p = orbit ? f.P!.Take(3).ToArray() : f.P!.Take(32).ToArray();
            if (orbit ? p.Length != 3 : p.Length < 4 || p.Length % 2 != 0) return null;
            p = orbit ? [Num(p[0], 0, 100), Num(p[1], 0, 100), Num(p[2], 0.5, 60)] : p.Select(v => Num(v, -10, 110)).ToArray();
            return new SlideAnimFlow(p, f.Q is "x" or "y" or "o" ? f.Q : null, Num(f.At, 0, 30), f.D > 0 ? Num(f.D, 0.8, 60) : 3.2,
                Math.Clamp(f.N, 1, 6), Color(f.C), f.S > 0 ? Num(f.S, 0.1, 1.5) : 0.42, f.Rev == true ? true : null);
        }).Where(f => f is not null).Select(f => f!).ToArray();
        var rings = (a.Rings ?? []).Where(r => r is not null).Take(AnimMaxRings).Select(r =>
            new SlideAnimRing(Num(r.X, 0, 100), Num(r.Y, 0, 100), Num(r.R, 0.3, 40), Num(r.At, 0, 30), Color(r.C), r.D > 0 ? Num(r.D, 1, 12) : 3.2)).ToArray();
        var sparks = (a.Sparks ?? []).Where(s => s is not null).Take(AnimMaxSparks).Select(s =>
        {
            var x = Num(s.X, 0, 99);
            var y = Num(s.Y, 0, 99);
            return new SlideAnimSpark(x, y, Num(s.W, 1, 100 - x), Num(s.H, 1, 100 - y), Math.Clamp(s.N, 1, 24), Num(s.At, 0, 30));
        }).ToArray();
        return new SlideAnim(Color(a.Bg), a.Base is "wipe" or "none" ? a.Base : null, parts,
            flows.Length > 0 ? flows : null, rings.Length > 0 ? rings : null, sparks.Length > 0 ? sparks : null);
    }

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static bool IsInteractive(string kind) => kind is Poll or Quiz or Scale or WordCloud or Qa or Open or Split;

    public static SlideData Parse(string json)
    {
        try { return JsonSerializer.Deserialize<SlideData>(json, Json) ?? new SlideData(); }
        catch (JsonException) { return new SlideData(); }
    }

    public static string Serialize(SlideData d) => JsonSerializer.Serialize(d, Json);

    /// <summary>Muharrirdan kelgan mazmunni tozalaydi va uzunliklarni cheklaydi.</summary>
    public static SlideData Normalize(string kind, SlideData d)
    {
        var options = kind is Poll or Quiz or Split
            ? (d.Options ?? []).Take(kind == Split ? SplitMaxOptions : 8).Select(o => TextUtil.Clean(o, 200)).ToArray()
            : null;
        int? correct = kind == Quiz && d.Correct is { } c && options is not null && c >= 0 && c < options.Length ? c : null;
        var labels = kind == Scale ? (d.Labels ?? []).Take(2).Select(l => TextUtil.Clean(l, 60)).ToArray() : null;
        var image = Guid.TryParse(d.Image, out var g) ? g.ToString() : null;
        var navy = kind is Poll or Quiz or Split && d.Theme == "navy";
        var banner = navy ? (d.Banner ?? []).Take(2).Select(b => TextUtil.Clean(b, 40).Replace('\n', ' ')).ToArray() : null;
        while (banner is { Length: > 0 } && banner[^1].Length == 0) banner = banner[..^1];
        var icons = navy && options is not null
            ? Enumerable.Range(0, options.Length).Select(i => d.Icons is { } ic && i < ic.Length && IconName().IsMatch(ic[i] ?? "") ? ic[i] : "").ToArray()
            : null;
        return new SlideData(
            Title: TextUtil.Clean(d.Title, 300),
            Body: kind == Text ? TextUtil.Clean(d.Body, 4000) : kind == Split && navy ? TextUtil.Clean(d.Body, 400) : null,
            Theme: navy ? "navy" : null,
            Kicker: navy ? TextUtil.Clean(d.Kicker, 120).Replace('\n', ' ') : null,
            Banner: banner is { Length: > 0 } ? banner : null,
            Icons: icons,
            Join: kind == Text && d.Join is { Length: 6 } j && j.All(char.IsAsciiDigit) ? j : null,
            Image: kind is Image or Text ? image : null,
            Anim: kind == Image && image is not null ? NormalizeAnim(d.Anim) : null,
            Link: kind == Image && d.Link is { Length: <= 300 } url && ((Uri.TryCreate(url, UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps) || (url.StartsWith("/j/") && url.Length == 9 && url[3..].All(char.IsAsciiDigit))) ? url : null,
            LinkLabel: kind == Image && TextUtil.Clean(d.LinkLabel, 60).Replace('\n', ' ') is { Length: > 0 } ll ? ll : null,
            LinkLight: kind == Image && d.LinkLight == true ? true : null,
            LinkBox: kind == Image && d.LinkBox is { Length: 4 } lb && lb.All(double.IsFinite) ? lb.Select(v => Math.Clamp(Math.Round(v, 2), 0, 100)).ToArray() : null,
            Options: options,
            Correct: correct,
            Labels: labels,
            MaxWords: kind == WordCloud ? Math.Clamp(d.MaxWords ?? 3, 1, 10) : null);
    }

    public static string InteractionId(long slideId) => "s" + slideId;

    /// <summary>Slaydni mavjud natija hisoblagichi tushunadigan savol ta'rifiga aylantiradi.</summary>
    public static InteractionDef ToDef(DeckSlide s, SlideData d) => new(
        InteractionId(s.Id),
        s.Kind switch
        {
            Poll or Quiz => InteractionDef.Poll,
            Scale => InteractionDef.Scale,
            WordCloud => InteractionDef.WordCloud,
            _ => InteractionDef.Qa,
        },
        d.Title ?? "",
        Options: d.Options ?? [],
        Labels: d.Labels,
        MaxWords: d.MaxWords,
        MaxQuestions: s.Kind == Open ? 3 : 5);
}

public static partial class TextUtil
{
    public static string Clean(string? s, int max)
    {
        if (string.IsNullOrWhiteSpace(s)) return "";
        var sb = new StringBuilder(s.Length);
        foreach (var ch in s.Normalize(NormalizationForm.FormC))
            if (!char.IsControl(ch) || ch == '\n') sb.Append(ch);
        var t = Spaces().Replace(sb.ToString(), " ").Trim();
        return t.Length > max ? t[..max].TrimEnd() : t;
    }

    public static string Word(string? raw)
    {
        var w = Clean(raw, 40).Replace('\n', ' ')
            .Replace('‘', '\'').Replace('’', '\'').Replace('ʻ', '\'').Replace('ʼ', '\'').Replace('`', '\'');
        w = w.Trim(' ', '.', ',', '!', '?', ';', ':', '"', '«', '»', '(', ')', '-');
        return w.Length > 30 ? w[..30] : w;
    }

    [GeneratedRegex(@"[ \t\r\f\v]+")]
    private static partial Regex Spaces();
}

/// <summary>Taqsimot natijasi: har variantning o'rtacha ulushi (foiz) va javob bergan ishtirokchilar soni.</summary>
public sealed record SplitOther(string Text, int Share);
public sealed record SplitResult(double[] Shares, int Total, SplitOther[] Others);

public static class RoomResults
{
    /// <summary>Slayd natijasini hisoblaydi (taqsimot — shu yerda, qolgan turlar — umumiy hisoblagichda).</summary>
    public static async Task<object> ComputeAsync(LiveDb db, ResultsService results, DeckSlide slide, SlideData data, CancellationToken ct = default)
    {
        if (slide.Kind != SlideKinds.Split) return await results.ComputeAsync(SlideKinds.ToDef(slide, data), ct);
        var id = SlideKinds.InteractionId(slide.Id);
        var n = data.Options?.Length ?? 0;
        var rows = await db.Responses.AsNoTracking().Where(r => r.InteractionId == id)
            .Select(r => new { r.ParticipantId, r.Text, r.Value }).ToListAsync(ct);
        var total = rows.Select(r => r.ParticipantId).Distinct().Count();
        var sums = new double[n];
        foreach (var r in rows)
            if (int.TryParse(r.Text, out var i) && i >= 0 && i < n) sums[i] += r.Value ?? 0;
        // «Boshqa» izohlari: har biri o'sha ishtirokchi «Boshqa» ga bergan foizi bilan, kattasi birinchi.
        var oi = SlideKinds.OtherIndex(data.Options).ToString();
        var gave = rows.Where(r => r.Text == oi).GroupBy(r => r.ParticipantId).ToDictionary(g => g.Key, g => g.First().Value ?? 0);
        var notes = await db.Questions.AsNoTracking().Where(q => q.InteractionId == id && !q.Hidden)
            .OrderByDescending(q => q.Id).Select(q => new { q.ParticipantId, q.Text }).Take(60).ToListAsync(ct);
        var others = notes.Select(q => new SplitOther(q.Text, gave.GetValueOrDefault(q.ParticipantId)))
            .OrderByDescending(o => o.Share).ToArray();
        return new SplitResult(sums.Select(s => total == 0 ? 0 : Math.Round(s / total, 1)).ToArray(), total, others);
    }
}

/// <summary>Har bir taqdimot xonasining holati: joriy slayd va to'g'ri javobi ochilgan viktorinalar. Xotirada.</summary>
public sealed class RoomState
{
    private readonly ConcurrentDictionary<string, int> _pos = new();
    private readonly ConcurrentDictionary<long, byte> _revealed = new();
    private readonly ConcurrentDictionary<string, (string Deck, Guid Pid)> _connections = new();

    public int Pos(string deck) => _pos.GetValueOrDefault(deck);

    public bool SetPos(string deck, int pos)
    {
        if (_pos.TryGetValue(deck, out var old) && old == pos) return false;
        _pos[deck] = pos;
        return true;
    }

    public bool IsRevealed(long slideId) => _revealed.ContainsKey(slideId);

    public void SetRevealed(long slideId, bool on)
    {
        if (on) _revealed[slideId] = 0;
        else _revealed.TryRemove(slideId, out _);
    }

    public void Enter(string connectionId, string deck, Guid pid) => _connections[connectionId] = (deck, pid);

    public string? Leave(string connectionId)
    {
        _presenters.TryRemove(connectionId, out _);
        return _connections.TryRemove(connectionId, out var v) ? v.Deck : null;
    }

    private readonly ConcurrentDictionary<string, string> _presenters = new();

    /// <summary>Boshqaruvchi ulanishi: u bor paytda tomoshabinlar unga ergashadi, yo'q paytda o'zlari varaqlaydi.</summary>
    public void EnterPresenter(string connectionId, string deck) => _presenters[connectionId] = deck;

    public bool HasPresenter(string deck) => _presenters.Values.Contains(deck);

    public int Count(string deck) => _connections.Values.Where(v => v.Deck == deck).Select(v => v.Pid).Distinct().Count();

    private readonly ConcurrentDictionary<string, (bool HideQr, bool HideResults)> _view = new();

    /// <summary>Ekran ko'rinishi (QR va javoblar yashirilganmi) — barcha boshqaruvchi va ekranlarda bir xil.</summary>
    public (bool HideQr, bool HideResults) View(string deck) => _view.TryGetValue(deck, out var v) ? v : (false, true);

    public void SetView(string deck, bool hideQr, bool hideResults) => _view[deck] = (hideQr, hideResults);

    /// <summary>Hozir ko'rsatilayotgan taqdimot (oxirgi marta boshqaruvchi ochgan). Bosh sahifa shuni ko'rsatadi.</summary>
    public string? Current { get; private set; }

    public void Touch(string deck) => Current = deck;

    public void Forget(string deck)
    {
        if (Current == deck) Current = null;
        _pos.TryRemove(deck, out _);
        _view.TryRemove(deck, out _);
    }
}

/// <summary>Xona natijalarini 250 ms da bir marta yuboradi (ko'p kishi bir vaqtda javob berganda ham).</summary>
public sealed class RoomBroadcaster(
    IServiceScopeFactory scopes,
    IHubContext<RoomHub> hub,
    RoomState state,
    ILogger<RoomBroadcaster> log) : BackgroundService
{
    private readonly ConcurrentDictionary<long, byte> _dirty = new();
    private readonly ConcurrentDictionary<string, byte> _presence = new();

    public void MarkResults(long slideId) => _dirty[slideId] = 0;

    public void MarkPresence(string deck) => _presence[deck] = 0;

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(250));
        while (await timer.WaitForNextTickAsync(ct))
        {
            try
            {
                foreach (var deck in _presence.Keys)
                {
                    _presence.TryRemove(deck, out _);
                    await hub.Clients.Group(deck).SendAsync("participants", state.Count(deck), ct);
                }
                foreach (var id in _dirty.Keys)
                {
                    _dirty.TryRemove(id, out _);
                    using var scope = scopes.CreateScope();
                    var db = scope.ServiceProvider.GetRequiredService<LiveDb>();
                    var slide = await db.DeckSlides.AsNoTracking().FirstOrDefaultAsync(s => s.Id == id, ct);
                    if (slide is null || !SlideKinds.IsInteractive(slide.Kind)) continue;
                    var data = await RoomResults.ComputeAsync(db, scope.ServiceProvider.GetRequiredService<ResultsService>(), slide, SlideKinds.Parse(slide.Data), ct);
                    await hub.Clients.Group(slide.DeckId).SendAsync("results", id, data, ct);
                }
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                log.LogError(e, "Xona natijalarini yuborishda xato");
            }
        }
    }
}
