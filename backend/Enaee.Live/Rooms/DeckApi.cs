using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using Enaee.Live.Data;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using QRCoder;

namespace Enaee.Live.Rooms;

public sealed record DeckInput(string? Title, bool? Anonymous = null);
public sealed record SlideInput(string? Kind, SlideData? Data, int? Pos);
public sealed record SlideBatch(SlideInput[]? Slides);

public static class DeckStore
{
    /// <summary>Slaydlarga berilgan barcha javoblarni o'chiradi.</summary>
    public static async Task ClearAnswers(LiveDb db, IEnumerable<long> slideIds)
    {
        var ids = slideIds.Select(SlideKinds.InteractionId).ToArray();
        if (ids.Length == 0) return;
        await db.Responses.Where(r => ids.Contains(r.InteractionId)).ExecuteDeleteAsync();
        await db.QuestionVotes.Where(v => db.Questions.Any(q => q.Id == v.QuestionId && ids.Contains(q.InteractionId))).ExecuteDeleteAsync();
        await db.Questions.Where(q => ids.Contains(q.InteractionId)).ExecuteDeleteAsync();
    }

    public static string NewId()
    {
        const string abc = "abcdefghjkmnpqrstuvwxyz23456789";
        return string.Create(10, 0, (span, _) =>
        {
            for (var i = 0; i < span.Length; i++) span[i] = abc[RandomNumberGenerator.GetInt32(abc.Length)];
        });
    }

    public static async Task<string> NewCode(LiveDb db)
    {
        for (var i = 0; i < 50; i++)
        {
            var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            if (!await db.Decks.AnyAsync(d => d.Code == code)) return code;
        }
        throw new InvalidOperationException("Bo'sh kod topilmadi.");
    }
}

public sealed record LoginBody(string? Login, string? Password);

public static class DeckApi
{
    private const int MaxSlides = 300;
    private const int MaxImage = 3 * 1024 * 1024;
    private const long MaxConvert = 80L * 1024 * 1024;
    private static readonly SemaphoreSlim ConvertGate = new(1, 1);

    public static void MapDecks(this WebApplication app)
    {
        // Admin kirishi: login + parol to'g'ri bo'lsa, keyingi so'rovlar uchun kalit qaytadi.
        app.MapPost("/api/auth/login", (LoginBody body, HttpContext http, LiveOptions o) =>
            o.CheckLogin(body.Login, body.Password, LiveOptions.ClientIp(http)) is { } token
                ? Results.Ok(new { token, login = o.AdminLogin })
                : Results.Json(new { error = "Login yoki parol noto'g'ri." }, statusCode: 401));

        var g = app.MapGroup("/api/decks").AddEndpointFilter(async (ctx, next) =>
        {
            var http = ctx.HttpContext;
            var o = http.RequestServices.GetRequiredService<LiveOptions>();
            // Yuklab olinadigan fayl (CSV) uchun kalit manzilda (?key=) keladi, qolgan hollarda sarlavhada.
            string? key = http.Request.Headers["X-Presenter-Key"];
            if (string.IsNullOrEmpty(key)) key = http.Request.Query["key"];
            return o.IsPresenter(key, LiveOptions.ClientIp(http)) ? await next(ctx) : Results.Unauthorized();
        });

        g.MapGet("", async (LiveDb db) =>
        {
            var decks = await db.Decks.AsNoTracking().OrderByDescending(d => d.UpdatedAt)
                .Select(d => new { d.Id, d.Title, d.Code, d.UpdatedAt, d.Anonymous, Slides = db.DeckSlides.Count(s => s.DeckId == d.Id) })
                .ToListAsync();
            return Results.Ok(decks);
        });

        g.MapPost("", async (DeckInput input, LiveDb db) =>
        {
            if (await db.Decks.CountAsync() >= 500) return Results.BadRequest(new { error = "Taqdimotlar soni chegaraga yetdi." });
            var now = DateTime.UtcNow;
            var deck = new Deck
            {
                Id = DeckStore.NewId(), Code = await DeckStore.NewCode(db), CreatedAt = now, UpdatedAt = now,
                Title = TextUtil.Clean(input.Title, 200) is { Length: > 0 } t ? t : "Yangi taqdimot",
                Anonymous = input.Anonymous ?? false,
            };
            db.Decks.Add(deck);
            await db.SaveChangesAsync();
            return Results.Ok(new { deck.Id, deck.Title, deck.Code });
        });

        g.MapGet("/{id}", async (string id, LiveDb db, LiveOptions o) =>
        {
            var deck = await db.Decks.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id);
            if (deck is null) return Results.NotFound();
            var slides = await db.DeckSlides.AsNoTracking().Where(s => s.DeckId == id).OrderBy(s => s.Pos).ThenBy(s => s.Id).ToListAsync();
            return Results.Ok(new
            {
                deck.Id, deck.Title, deck.Code, deck.Anonymous, JoinUrl = o.PublicUrl + "/j/" + deck.Code,
                Slides = slides.Select(s => new RoomSlide(s.Id, s.Kind, SlideKinds.Parse(s.Data))),
            });
        });

        g.MapPut("/{id}", async (string id, DeckInput input, LiveDb db, IHubContext<RoomHub> hub) =>
        {
            var deck = await db.Decks.FirstOrDefaultAsync(d => d.Id == id);
            if (deck is null) return Results.NotFound();
            if (TextUtil.Clean(input.Title, 200) is { Length: > 0 } t) deck.Title = t;
            if (input.Anonymous is { } anon) deck.Anonymous = anon;
            deck.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
            await hub.Clients.Group(id).SendAsync("changed");
            return Results.Ok();
        });

        g.MapDelete("/{id}", async (string id, LiveDb db, RoomState state, IHubContext<RoomHub> hub) =>
        {
            var slideIds = await db.DeckSlides.Where(s => s.DeckId == id).Select(s => s.Id).ToListAsync();
            await using var tx = await db.Database.BeginTransactionAsync();
            await DeckStore.ClearAnswers(db, slideIds);
            await db.DeckSlides.Where(s => s.DeckId == id).ExecuteDeleteAsync();
            await db.DeckImages.Where(i => i.DeckId == id).ExecuteDeleteAsync();
            await db.DeckParticipants.Where(p => p.DeckId == id).ExecuteDeleteAsync();
            await db.Decks.Where(d => d.Id == id).ExecuteDeleteAsync();
            await tx.CommitAsync();
            state.Forget(id);
            await hub.Clients.Group(id).SendAsync("gone");
            return Results.Ok();
        });

        // Bir yoki bir nechta slayd qo'shish (fayl yuklanganda sahifalar bitta so'rovda keladi).
        g.MapPost("/{id}/slides", async (string id, SlideBatch batch, LiveDb db, IHubContext<RoomHub> hub) =>
        {
            var deck = await db.Decks.FirstOrDefaultAsync(d => d.Id == id);
            if (deck is null) return Results.NotFound();
            var items = batch.Slides ?? [];
            if (items.Length is 0 or > 200) return Results.BadRequest(new { error = "Slaydlar soni noto'g'ri." });
            var existing = await db.DeckSlides.Where(s => s.DeckId == id).OrderBy(s => s.Pos).ThenBy(s => s.Id).ToListAsync();
            if (existing.Count + items.Length > MaxSlides) return Results.BadRequest(new { error = $"Bitta taqdimotda ko'pi bilan {MaxSlides} ta slayd bo'ladi." });
            var at = Math.Clamp(items[0].Pos ?? existing.Count, 0, existing.Count);
            var added = new List<DeckSlide>();
            foreach (var it in items)
            {
                if (it.Kind is null || !SlideKinds.All.Contains(it.Kind)) return Results.BadRequest(new { error = "Noma'lum slayd turi." });
                var slide = new DeckSlide { DeckId = id, Kind = it.Kind, Data = SlideKinds.Serialize(SlideKinds.Normalize(it.Kind, it.Data ?? new SlideData())) };
                added.Add(slide);
                db.DeckSlides.Add(slide);
            }
            existing.InsertRange(at, added);
            for (var i = 0; i < existing.Count; i++) existing[i].Pos = i;
            deck.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
            await hub.Clients.Group(id).SendAsync("changed");
            return Results.Ok(added.Select(s => new RoomSlide(s.Id, s.Kind, SlideKinds.Parse(s.Data))));
        });

        g.MapPut("/{id}/slides/{slideId:long}", async (string id, long slideId, SlideInput input, LiveDb db, IHubContext<RoomHub> hub) =>
        {
            var slide = await db.DeckSlides.FirstOrDefaultAsync(s => s.Id == slideId && s.DeckId == id);
            if (slide is null) return Results.NotFound();
            var old = SlideKinds.Parse(slide.Data);
            var data = SlideKinds.Normalize(slide.Kind, input.Data ?? new SlideData());
            slide.Data = SlideKinds.Serialize(data);
            if (old.Image is not null && old.Image != data.Image && Guid.TryParse(old.Image, out var img))
                await db.DeckImages.Where(i => i.Id == img && i.DeckId == id).ExecuteDeleteAsync();
            if (await db.Decks.FirstOrDefaultAsync(d => d.Id == id) is { } deck) deck.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
            await hub.Clients.Group(id).SendAsync("changed");
            return Results.Ok(new RoomSlide(slide.Id, slide.Kind, data));
        });

        g.MapDelete("/{id}/slides/{slideId:long}", async (string id, long slideId, LiveDb db, IHubContext<RoomHub> hub) =>
        {
            var slide = await db.DeckSlides.FirstOrDefaultAsync(s => s.Id == slideId && s.DeckId == id);
            if (slide is null) return Results.NotFound();
            await DeckStore.ClearAnswers(db, [slide.Id]);
            if (Guid.TryParse(SlideKinds.Parse(slide.Data).Image, out var img))
                await db.DeckImages.Where(i => i.Id == img && i.DeckId == id).ExecuteDeleteAsync();
            db.DeckSlides.Remove(slide);
            await db.SaveChangesAsync();
            await hub.Clients.Group(id).SendAsync("changed");
            return Results.Ok();
        });

        // Istalgan havola uchun QR kod (slaydga qo'yish uchun). Faqat boshqaruvchi.
        g.MapGet("/qr.png", (string? text) =>
        {
            if (text is null || text.Length > 500 || !Uri.TryCreate(text, UriKind.Absolute, out var u) || u.Scheme is not ("http" or "https"))
                return Results.BadRequest(new { error = "Havola noto'g'ri." });
            using var gen = new QRCodeGenerator();
            using var data = gen.CreateQrCode(text, QRCodeGenerator.ECCLevel.M);
            return Results.File(new PngByteQRCode(data).GetGraphic(20), "image/png");
        });

        // Slaydlar tartibi: tana — slayd raqamlari yangi tartibda.
        g.MapPut("/{id}/order", async (string id, [Microsoft.AspNetCore.Mvc.FromBody] long[] order, LiveDb db, IHubContext<RoomHub> hub) =>
        {
            var slides = await db.DeckSlides.Where(s => s.DeckId == id).ToListAsync();
            var rank = order.Select((sid, i) => (sid, i)).GroupBy(x => x.sid).ToDictionary(x => x.Key, x => x.First().i);
            var pos = 0;
            foreach (var s in slides.OrderBy(s => rank.GetValueOrDefault(s.Id, int.MaxValue)).ThenBy(s => s.Pos)) s.Pos = pos++;
            await db.SaveChangesAsync();
            await hub.Clients.Group(id).SendAsync("changed");
            return Results.Ok();
        });

        // Rasm yuklash: tana — JPEG/PNG/WebP (mijoz oldindan kichraytiradi).
        g.MapPost("/{id}/images", async (string id, HttpRequest req, LiveDb db) =>
        {
            if (!await db.Decks.AnyAsync(d => d.Id == id)) return Results.NotFound();
            var data = await ReadBody(req, MaxImage);
            if (data is null) return Results.BadRequest(new { error = "Rasm juda katta (3 MB dan oshmasin)." });
            var type =
                data.Length > 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF ? "image/jpeg" :
                data.Length > 8 && data[0] == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47 ? "image/png" :
                data.Length > 12 && data[0] == 0x52 && data[1] == 0x49 && data[2] == 0x46 && data[3] == 0x46
                    && data[8] == 0x57 && data[9] == 0x45 && data[10] == 0x42 && data[11] == 0x50 ? "image/webp" : null;
            if (type is null) return Results.BadRequest(new { error = "Faqat JPEG, PNG yoki WebP rasm." });
            var image = new DeckImage { Id = Guid.NewGuid(), DeckId = id, ContentType = type, Data = data };
            db.DeckImages.Add(image);
            await db.SaveChangesAsync();
            return Results.Ok(new { id = image.Id });
        });

        // PPTX → PDF (LibreOffice). PDF sahifalarini brauzer rasmga aylantirib, slayd qilib yuklaydi.
        g.MapPost("/convert", async (HttpRequest req, ILoggerFactory logs) =>
        {
            var log = logs.CreateLogger("Convert");
            if (req.HttpContext.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } f) f.MaxRequestBodySize = MaxConvert;
            var dir = Path.Combine(Path.GetTempPath(), "conv-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(dir);
            if (!await ConvertGate.WaitAsync(TimeSpan.FromMinutes(3))) return Results.Json(new { error = "Server band. Birozdan keyin urinib ko'ring." }, statusCode: 503);
            try
            {
                var src = Path.Combine(dir, "in.pptx");
                await using (var file = File.Create(src))
                {
                    var buf = new byte[64 * 1024];
                    long total = 0;
                    int n;
                    while ((n = await req.Body.ReadAsync(buf)) > 0)
                    {
                        total += n;
                        if (total > MaxConvert) return Results.BadRequest(new { error = "Fayl juda katta (80 MB dan oshmasin)." });
                        await file.WriteAsync(buf.AsMemory(0, n));
                    }
                }
                var head = new byte[4];
                await using (var check = File.OpenRead(src)) _ = await check.ReadAsync(head);
                if (head[0] != 0x50 || head[1] != 0x4B) return Results.BadRequest(new { error = "Bu PowerPoint (.pptx) fayl emas." });

                var psi = new ProcessStartInfo("soffice")
                {
                    RedirectStandardError = true, RedirectStandardOutput = true, UseShellExecute = false,
                };
                foreach (var a in new[] { "--headless", "--norestore", "--nolockcheck", $"-env:UserInstallation=file://{dir}/profile", "--convert-to", "pdf", "--outdir", dir, src })
                    psi.ArgumentList.Add(a);
                using var p = Process.Start(psi);
                if (p is null) return Results.Json(new { error = "Serverda PowerPoint o'girgich o'rnatilmagan." }, statusCode: 501);
                using var cts = new CancellationTokenSource(TimeSpan.FromMinutes(4));
                try { await p.WaitForExitAsync(cts.Token); }
                catch (OperationCanceledException)
                {
                    try { p.Kill(true); } catch { }
                    return Results.Json(new { error = "Faylni o'girish juda uzoq davom etdi." }, statusCode: 504);
                }
                var pdf = Path.Combine(dir, "in.pdf");
                if (!File.Exists(pdf))
                {
                    log.LogWarning("PPTX o'girilmadi: {Err}", await p.StandardError.ReadToEndAsync());
                    return Results.BadRequest(new { error = "Faylni o'girib bo'lmadi. PowerPoint'da PDF qilib saqlab, PDF ni yuklab ko'ring." });
                }
                return Results.File(await File.ReadAllBytesAsync(pdf), "application/pdf");
            }
            catch (System.ComponentModel.Win32Exception)
            {
                return Results.Json(new { error = "Serverda PowerPoint o'girgich o'rnatilmagan. PDF yuklang." }, statusCode: 501);
            }
            finally
            {
                ConvertGate.Release();
                try { Directory.Delete(dir, true); } catch { }
            }
        });

        // Taqdimot natijalari (Excel'da ochiladi): UTF-16, tabulyatsiya bilan.
        g.MapGet("/{id}/export.csv", async (string id, LiveDb db) =>
        {
            var deck = await db.Decks.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id);
            if (deck is null) return Results.NotFound();
            var slides = await db.DeckSlides.AsNoTracking().Where(s => s.DeckId == id).OrderBy(s => s.Pos).ThenBy(s => s.Id).ToListAsync();
            var names = new Dictionary<string, string>
            {
                [SlideKinds.Poll] = "so'rovnoma", [SlideKinds.Quiz] = "viktorina", [SlideKinds.Scale] = "baho",
                [SlideKinds.WordCloud] = "so'zlar buluti", [SlideKinds.Qa] = "savol-javob", [SlideKinds.Open] = "ochiq javob",
                [SlideKinds.Split] = "taqsimot",
            };
            var people = await db.DeckParticipants.AsNoTracking().Where(p => p.DeckId == id).ToDictionaryAsync(p => p.ParticipantId, p => p.Name);
            var sb = new StringBuilder("Slayd\tSavol\tTuri\tIshtirokchi\tF.I.Sh.\tJavob\tTo'g'rimi\tOvozlar\tVaqt (Toshkent)\n");
            string Cell(string? s) => "\"" + (s ?? "").Replace("\"", "\"\"").Replace('\t', ' ').Replace('\n', ' ') + "\"";
            string Who(Guid x) => x.ToString("N")[..8];
            string When(DateTime utc) => (utc + TimeSpan.FromHours(5)).ToString("dd.MM.yyyy HH:mm:ss");
            for (var i = 0; i < slides.Count; i++)
            {
                var s = slides[i];
                if (!SlideKinds.IsInteractive(s.Kind)) continue;
                var d = SlideKinds.Parse(s.Data);
                var iid = SlideKinds.InteractionId(s.Id);
                var head = $"{i + 1}\t{Cell(d.Title?.Replace("*", ""))}\t{Cell(names[s.Kind])}";
                if (s.Kind == SlideKinds.Split)
                {
                    var notes = await db.Questions.AsNoTracking().Where(q => q.InteractionId == iid && !q.Hidden).OrderBy(q => q.CreatedAt).ToListAsync();
                    foreach (var r in notes) sb.Append($"{head}\t{Who(r.ParticipantId)}\t{Cell(people.GetValueOrDefault(r.ParticipantId))}\t{Cell("Boshqa (izoh): " + r.Text)}\t\t\t{When(r.CreatedAt)}\n");
                }
                if (s.Kind is SlideKinds.Qa or SlideKinds.Open)
                {
                    var rows = await db.Questions.AsNoTracking().Where(q => q.InteractionId == iid && !q.Hidden)
                        .Select(q => new { q.ParticipantId, q.Text, q.CreatedAt, Votes = db.QuestionVotes.Count(v => v.QuestionId == q.Id) })
                        .OrderBy(q => q.CreatedAt).ToListAsync();
                    foreach (var r in rows) sb.Append($"{head}\t{Who(r.ParticipantId)}\t{Cell(people.GetValueOrDefault(r.ParticipantId))}\t{Cell(r.Text)}\t\t{r.Votes}\t{When(r.CreatedAt)}\n");
                }
                else
                {
                    var rows = await db.Responses.AsNoTracking().Where(r => r.InteractionId == iid).OrderBy(r => r.Id).ToListAsync();
                    foreach (var r in rows)
                    {
                        var answer = s.Kind is SlideKinds.Poll or SlideKinds.Quiz && r.Value is { } v && v < (d.Options?.Length ?? 0)
                            ? d.Options![v]
                            : s.Kind == SlideKinds.Split && int.TryParse(r.Text, out var oi) && oi >= 0 && oi < (d.Options?.Length ?? 0)
                                ? $"{d.Options![oi]}: {r.Value}%"
                                : r.Text ?? r.Value?.ToString();
                        var right = s.Kind == SlideKinds.Quiz && d.Correct is { } c ? (r.Value == c ? "ha" : "yo'q") : "";
                        sb.Append($"{head}\t{Who(r.ParticipantId)}\t{Cell(people.GetValueOrDefault(r.ParticipantId))}\t{Cell(answer)}\t{right}\t\t{When(r.CreatedAt)}\n");
                    }
                }
            }
            var bytes = Encoding.Unicode.GetPreamble().Concat(Encoding.Unicode.GetBytes(sb.ToString())).ToArray();
            return Results.File(bytes, "text/csv; charset=utf-16", $"natijalar-{deck.Code}.csv");
        });

        // ---------- Kalitsiz (tomoshabinlar uchun) ----------

        // Bosh sahifa: hozir ko'rsatilayotgan taqdimot (bo'lmasa — oxirgi tahrirlangani).
        app.MapGet("/api/current", async (LiveDb db, RoomState state) =>
        {
            var id = state.Current;
            if (id is null || !await db.Decks.AnyAsync(d => d.Id == id))
                id = await db.Decks.AsNoTracking().Where(d => !d.Anonymous).OrderByDescending(d => d.UpdatedAt).Select(d => d.Id).FirstOrDefaultAsync();
            // live: boshqaruvchi «Ko'rsatish» da ochgan — telefonlar shu taqdimotga o'tadi.
            return Results.Ok(new { id, live = id is not null && id == state.Current });
        });

        app.MapGet("/api/deck-image/{imageId:guid}", async (Guid imageId, HttpResponse res, LiveDb db) =>
        {
            var img = await db.DeckImages.AsNoTracking().FirstOrDefaultAsync(i => i.Id == imageId);
            if (img is null) return Results.NotFound();
            res.Headers.CacheControl = "public, max-age=31536000, immutable";
            res.Headers.XContentTypeOptions = "nosniff";
            return Results.File(img.Data, img.ContentType);
        });

        app.MapGet("/api/deck-qr/{code}.png", async (string code, long? s, LiveDb db, LiveOptions o) =>
        {
            if (!await db.Decks.AnyAsync(d => d.Code == code)) return Results.NotFound();
            using var gen = new QRCodeGenerator();
            // s — mustaqil ko'rishda: telefon aynan shu savolni ochadi.
            using var data = gen.CreateQrCode(o.PublicUrl + "/j/" + code + (s is > 0 ? "?s=" + s : ""), QRCodeGenerator.ECCLevel.M);
            return Results.File(new PngByteQRCode(data).GetGraphic(20), "image/png");
        });
    }

    private static async Task<byte[]?> ReadBody(HttpRequest req, int max)
    {
        if (req.ContentLength is { } len && len > max) return null;
        using var ms = new MemoryStream();
        var buf = new byte[32 * 1024];
        int n;
        while ((n = await req.Body.ReadAsync(buf)) > 0)
        {
            if (ms.Length + n > max) return null;
            ms.Write(buf, 0, n);
        }
        return ms.ToArray();
    }
}
