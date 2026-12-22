using System.Text;
using Enaee.Live;
using Enaee.Live.Data;
using Enaee.Live.Hubs;
using Enaee.Live.Services;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using QRCoder;

var builder = WebApplication.CreateBuilder(args);

var options = LiveOptions.FromConfiguration(builder.Configuration);
builder.Services.AddSingleton(options);
builder.Services.AddSingleton(InteractionCatalog.Load(Path.Combine(AppContext.BaseDirectory, "interactions.json")));
builder.Services.AddDbContext<LiveDb>(o => o.UseNpgsql(builder.Configuration.GetConnectionString("Db")));
builder.Services.AddScoped<ResultsService>();
builder.Services.AddSingleton<Presence>();
builder.Services.AddSingleton<SlideState>();
builder.Services.AddSingleton<Broadcaster>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<Broadcaster>());
// Muharrirda yaratilgan taqdimotlar (har biri alohida jonli xona).
builder.Services.AddSingleton<Enaee.Live.Rooms.RoomState>();
builder.Services.AddSingleton<Enaee.Live.Rooms.RoomBroadcaster>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<Enaee.Live.Rooms.RoomBroadcaster>());
builder.Services.AddSignalR(o =>
{
    o.MaximumReceiveMessageSize = 8 * 1024;
    o.EnableDetailedErrors = false; // HubException xabarlari baribir mijozga boradi
});

var app = builder.Build();

await LiveDb.InitAsync(app.Services, app.Logger);

app.MapGet("/api/health", () => Results.Ok(new { ok = true }));

app.MapGet("/api/config", (LiveOptions o, InteractionCatalog c) => Results.Ok(new { joinUrl = o.JoinUrl, interactions = c.All }));

// Tomoshabin sahifasiga olib boradigan QR kod (faqat sozlangan manzil uchun).
var qrPng = new Lazy<byte[]>(() =>
{
    using var gen = new QRCodeGenerator();
    using var data = gen.CreateQrCode(options.JoinUrl, QRCodeGenerator.ECCLevel.M);
    return new PngByteQRCode(data).GetGraphic(20);
});
app.MapGet("/api/join-qr.png", () => Results.File(qrPng.Value, "image/png"));

app.MapGet("/api/presenter/check", (HttpRequest req, LiveOptions o) =>
    o.IsPresenter(req.Headers["X-Presenter-Key"], LiveOptions.ClientIp(req.HttpContext)) ? Results.Ok(new { ok = true }) : Results.Unauthorized());

// Barcha javoblar CSV ko'rinishida (Excel'da ochiladi). Faqat ma'ruzachi kaliti bilan.
app.MapGet("/api/export.csv", async (string? key, HttpContext http, LiveOptions o, LiveDb db, InteractionCatalog c) =>
{
    if (!o.IsPresenter(key, LiveOptions.ClientIp(http))) return Results.Unauthorized();
    // Takliflar matni boshidagi slayd kaliti ("[gg6] ...") → slayd nomi. Kalitlar: slides/index.ts dagi `review`.
    var slideNames = new Dictionary<string, string>
    {
        ["gg1"] = "NQAAE at a glance", ["gg2"] = "The Scale We Work With",
        ["gg3"] = "One national agency across the whole education system",
        ["gg4"] = "Unified Digital Platform for Quality Assurance",
        ["gg5"] = "International Accreditation Organisations Recognised in Uzbekistan",
        ["gg6"] = "Engineering Education in Uzbekistan", ["gg7"] = "Institutional & Programme Accreditation Flow",
        ["experts"] = "Qualified Experts Pool", ["gg9"] = "International Advisory Board", ["gg10"] = "Thank you",
    };
    var typeNames = new Dictionary<string, string>
    {
        [InteractionDef.Poll] = "so'rovnoma", [InteractionDef.Scale] = "baho", [InteractionDef.WordCloud] = "so'z", [InteractionDef.Qa] = "savol",
    };
    var tashkent = TimeSpan.FromHours(5);
    var sb = new StringBuilder("Savol\tTuri\tSlayd\tIshtirokchi\tJavob\tMatn\tOvozlar\tHolat\tVaqt (Toshkent)\n");
    string Cell(string? s) => "\"" + (s ?? "").Replace("\"", "\"\"").Replace('\t', ' ') + "\"";
    string Who(Guid g) => g.ToString("N")[..8];
    string When(DateTime utc) => (utc + tashkent).ToString("dd.MM.yyyy HH:mm:ss");
    foreach (var r in await db.Responses.OrderBy(r => r.InteractionId).ThenBy(r => r.Id).ToListAsync())
    {
        var def = c.Get(r.InteractionId);
        var value = def?.Type == InteractionDef.Poll && r.Value is { } v && v < def.Options!.Length ? def.Options[v] : r.Value?.ToString();
        var type = def is not null && typeNames.TryGetValue(def.Type, out var tn) ? tn : "";
        sb.Append($"{Cell(def?.Question ?? r.InteractionId)}\t{Cell(type)}\t\t{Who(r.ParticipantId)}\t{Cell(value)}\t{Cell(r.Text)}\t\t\t{When(r.CreatedAt)}\n");
    }
    var questions = await db.Questions
        .Select(q => new { q, Votes = db.QuestionVotes.Count(v => v.QuestionId == q.Id) })
        .OrderBy(x => x.q.Id).ToListAsync();
    foreach (var x in questions)
    {
        var text = x.q.Text;
        var slide = "";
        var m = System.Text.RegularExpressions.Regex.Match(text, @"^\[([a-z0-9]+)\]\s*");
        if (m.Success)
        {
            slide = slideNames.TryGetValue(m.Groups[1].Value, out var name) ? name : m.Groups[1].Value;
            text = text[m.Length..];
        }
        var isSuggestion = x.q.InteractionId == "takliflar";
        var state = x.q.Hidden ? "yashirilgan" : x.q.Answered ? "javob berildi" : "";
        sb.Append($"{Cell(c.Get(x.q.InteractionId)?.Question ?? x.q.InteractionId)}\t{Cell(isSuggestion ? "taklif" : "savol")}\t{Cell(slide)}\t{Who(x.q.ParticipantId)}\t\t{Cell(text)}\t{x.Votes}\t{Cell(state)}\t{When(x.q.CreatedAt)}\n");
    }
    // UTF-16 (BOM bilan) + tabulyatsiya: Excel istalgan til sozlamasida ustunlarga to'g'ri ajratadi va o'zbekcha harflarni buzmaydi.
    var bytes = Encoding.Unicode.GetPreamble().Concat(Encoding.Unicode.GetBytes(sb.ToString())).ToArray();
    return Results.File(bytes, "text/csv; charset=utf-16", "enaee-javoblar.csv");
});

// ---------- Suratlar (tahrirlash rejimida yuklanadi) ----------

static bool SlotOk(string slot) => slot.Length is > 0 and <= 32 && slot.All(ch => ch is >= 'a' and <= 'z' or >= '0' and <= '9' or '-');

app.MapGet("/api/photo/{slot}", async (string slot, HttpResponse res, LiveDb db) =>
{
    if (!SlotOk(slot)) return Results.NotFound();
    var p = await db.Photos.AsNoTracking().FirstOrDefaultAsync(x => x.Slot == slot);
    if (p is null) return Results.NotFound();
    // Manzilda versiya (?v=) bor, shuning uchun uzoq keshlash xavfsiz.
    res.Headers.CacheControl = "public, max-age=31536000, immutable";
    res.Headers.XContentTypeOptions = "nosniff";
    return Results.File(p.Data, p.ContentType);
});

// Surat yuklash: tana — JPEG/PNG/WebP (mijoz oldindan kichraytiradi), kalit X-Presenter-Key sarlavhasida.
app.MapPut("/api/photo/{slot}", async (string slot, HttpRequest req, LiveOptions o, LiveDb db, IHubContext<LiveHub> hub) =>
{
    if (!o.IsPresenter(req.Headers["X-Presenter-Key"], LiveOptions.ClientIp(req.HttpContext))) return Results.Unauthorized();
    if (!SlotOk(slot)) return Results.BadRequest(new { error = "Noto'g'ri joy nomi." });
    const int max = 900 * 1024;
    if (req.ContentLength is > max) return Results.BadRequest(new { error = "Surat juda katta." });
    using var ms = new MemoryStream();
    var buf = new byte[16 * 1024];
    int n;
    while ((n = await req.Body.ReadAsync(buf)) > 0)
    {
        if (ms.Length + n > max) return Results.BadRequest(new { error = "Surat juda katta." });
        ms.Write(buf, 0, n);
    }
    var data = ms.ToArray();
    // Turi sarlavhaga emas, fayl boshidagi belgilarga qarab aniqlanadi.
    var type =
        data.Length > 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF ? "image/jpeg" :
        data.Length > 8 && data[0] == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47 ? "image/png" :
        data.Length > 12 && data[0] == 0x52 && data[1] == 0x49 && data[2] == 0x46 && data[3] == 0x46
            && data[8] == 0x57 && data[9] == 0x45 && data[10] == 0x42 && data[11] == 0x50 ? "image/webp" : null;
    if (type is null) return Results.BadRequest(new { error = "Faqat JPEG, PNG yoki WebP surat." });

    var version = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    var row = await db.Photos.FindAsync(slot);
    if (row is null) db.Photos.Add(new Photo { Slot = slot, ContentType = type, Data = data, Version = version });
    else
    {
        row.ContentType = type;
        row.Data = data;
        row.Version = version;
    }
    await db.SaveChangesAsync();
    await hub.Clients.All.SendAsync("photo", slot, version);
    return Results.Ok(new { version });
});

app.MapDelete("/api/photo/{slot}", async (string slot, HttpRequest req, LiveOptions o, LiveDb db, IHubContext<LiveHub> hub) =>
{
    if (!o.IsPresenter(req.Headers["X-Presenter-Key"], LiveOptions.ClientIp(req.HttpContext))) return Results.Unauthorized();
    if (!SlotOk(slot)) return Results.NotFound();
    await db.Photos.Where(x => x.Slot == slot).ExecuteDeleteAsync();
    await hub.Clients.All.SendAsync("photo", slot, 0L);
    return Results.Ok();
});

app.MapHub<LiveHub>("/hubs/live");

Enaee.Live.Rooms.DeckApi.MapDecks(app);
app.MapHub<Enaee.Live.Rooms.RoomHub>("/hubs/room");

app.Run();
