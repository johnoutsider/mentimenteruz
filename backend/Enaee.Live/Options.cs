using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Enaee.Live;

/// <summary>Muhit sozlamalari: tomoshabinlar manzili va ma'ruzachi kaliti.</summary>
public sealed class LiveOptions
{
    private readonly byte[] _key;

    private LiveOptions(string publicUrl, string key)
    {
        PublicUrl = publicUrl.TrimEnd('/');
        _key = Encoding.UTF8.GetBytes(key);
    }

    /// <summary>Saytning tashqi manzili (telefonlar shu manzilga kiradi), masalan http://172.16.16.162:8091.</summary>
    public string PublicUrl { get; }

    /// <summary>Tomoshabin sahifasi — QR kod shu manzilni ko'rsatadi.</summary>
    public string JoinUrl => PublicUrl + "/j";

    /// <summary>Boshqaruv sahifasiga kirish logini (ADMIN_LOGIN, standart: admin).</summary>
    public string AdminLogin { get; private init; } = "admin";

    /// <summary>Boshqaruv paroli (ADMIN_PASSWORD). Berilmasa parol sifatida PRESENTER_KEY ishlatiladi.</summary>
    private byte[]? AdminPassword { get; init; }

    /// <summary>Login va parolni tekshiradi; to'g'ri bo'lsa keyingi so'rovlar uchun kalitni qaytaradi.
    /// Xato urinishlar manzil bo'yicha cheklanadi (IsPresenter bilan bir xil hisob).</summary>
    public string? CheckLogin(string? login, string? password, string? ip)
    {
        if (string.IsNullOrEmpty(password)) return null;
        var ok = string.Equals(login?.Trim(), AdminLogin, StringComparison.OrdinalIgnoreCase)
                 && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(password), AdminPassword ?? _key);
        var key = Encoding.UTF8.GetString(_key);
        return IsPresenter(ok ? key : "\u0000" + password, ip) ? key : null;
    }
    public bool IsPresenter(string? key) =>
        !string.IsNullOrEmpty(key) && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(key), _key);

    // Kalit qisqa bo'lishi mumkin, shuning uchun taxmin qilib topishni qiyinlashtiramiz:
    // bitta manzildan 10 daqiqada 8 marta xato kalit kelsa, o'sha manzil 15 daqiqaga bloklanadi.
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, (int Count, DateTime Start, DateTime Until)> _fails = new();

    public bool IsPresenter(string? key, string? ip)
    {
        ip = string.IsNullOrEmpty(ip) ? "?" : ip;
        var now = DateTime.UtcNow;
        if (_fails.TryGetValue(ip, out var f) && f.Until > now) return false;
        if (IsPresenter(key)) return true;
        if (string.IsNullOrEmpty(key)) return false;
        _fails.AddOrUpdate(ip, _ => (1, now, DateTime.MinValue), (_, o) =>
        {
            var fresh = now - o.Start > TimeSpan.FromMinutes(10);
            var count = fresh ? 1 : o.Count + 1;
            return (count, fresh ? now : o.Start, count >= 8 ? now.AddMinutes(15) : DateTime.MinValue);
        });
        if (_fails.Count > 5000) _fails.Clear();
        return false;
    }

    /// <summary>Mijozning haqiqiy manzili: proksi zanjiridagi (X-Forwarded-For) o'ngdan birinchi tashqi manzil.</summary>
    public static string? ClientIp(HttpContext? ctx)
    {
        if (ctx is null) return null;
        var chain = ctx.Request.Headers["X-Forwarded-For"].ToString().Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        for (var i = chain.Length - 1; i >= 0; i--)
            if (System.Net.IPAddress.TryParse(chain[i], out var a) && !IsPrivate(a)) return a.ToString();
        return chain.Length > 0 ? chain[^1] : ctx.Connection.RemoteIpAddress?.ToString();
    }

    private static bool IsPrivate(System.Net.IPAddress a)
    {
        if (System.Net.IPAddress.IsLoopback(a)) return true;
        var b = a.MapToIPv4().GetAddressBytes();
        return b[0] == 10 || (b[0] == 172 && b[1] >= 16 && b[1] <= 31) || (b[0] == 192 && b[1] == 168);
    }

    public static LiveOptions FromConfiguration(IConfiguration cfg)
    {
        var key = cfg["PRESENTER_KEY"];
        if (string.IsNullOrWhiteSpace(key) || key.Length < 8)
            throw new InvalidOperationException("PRESENTER_KEY muhit o'zgaruvchisi kamida 8 belgi bo'lishi kerak (.env faylida).");
        var login = cfg["ADMIN_LOGIN"];
        return new LiveOptions(cfg["PUBLIC_URL"] ?? "http://localhost:8091", key)
        {
            AdminLogin = string.IsNullOrWhiteSpace(login) ? "admin" : login.Trim(),
            AdminPassword = string.IsNullOrEmpty(cfg["ADMIN_PASSWORD"]) ? null : Encoding.UTF8.GetBytes(cfg["ADMIN_PASSWORD"]!),
        };
    }
}

/// <summary>Interaktiv savol (slayd) ta'rifi — interactions.json dan o'qiladi.</summary>
public sealed record InteractionDef(
    string Id,
    string Type,
    string Question,
    string[]? Options = null,
    string[]? Labels = null,
    int? MaxWords = null,
    int? MaxQuestions = null)
{
    public const string Poll = "poll";
    public const string Scale = "scale";
    public const string WordCloud = "wordcloud";
    public const string Qa = "qa";

    public int WordLimit => Math.Clamp(MaxWords ?? 3, 1, 10);
    public int QuestionLimit => Math.Clamp(MaxQuestions ?? 5, 1, 200);
}

public sealed class InteractionCatalog
{
    private static readonly HashSet<string> Types = [InteractionDef.Poll, InteractionDef.Scale, InteractionDef.WordCloud, InteractionDef.Qa];
    private readonly Dictionary<string, InteractionDef> _byId;

    private InteractionCatalog(List<InteractionDef> all)
    {
        All = all;
        _byId = all.ToDictionary(d => d.Id, StringComparer.Ordinal);
    }

    public IReadOnlyList<InteractionDef> All { get; }

    public InteractionDef? Get(string? id) => id is not null && _byId.TryGetValue(id, out var d) ? d : null;

    public static InteractionCatalog Load(string path)
    {
        var list = JsonSerializer.Deserialize<List<InteractionDef>>(File.ReadAllText(path), new JsonSerializerOptions(JsonSerializerDefaults.Web))
                   ?? throw new InvalidOperationException("interactions.json bo'sh");
        foreach (var d in list)
        {
            if (string.IsNullOrWhiteSpace(d.Id) || d.Id.Length > 64) throw new InvalidOperationException($"Noto'g'ri id: {d.Id}");
            if (!Types.Contains(d.Type)) throw new InvalidOperationException($"{d.Id}: noma'lum tur {d.Type}");
            if (d.Type == InteractionDef.Poll && (d.Options is null || d.Options.Length is < 2 or > 8))
                throw new InvalidOperationException($"{d.Id}: so'rovnomada 2–8 ta variant bo'lishi kerak");
        }
        if (list.Select(d => d.Id).Distinct().Count() != list.Count) throw new InvalidOperationException("interactions.json: id takrorlangan");
        return new InteractionCatalog(list);
    }
}
