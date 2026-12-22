using Microsoft.EntityFrameworkCore;

namespace Enaee.Live.Data;

/// <summary>So'rovnoma, shkala va so'zlar buluti javobi. So'rovnoma/shkalada bitta ishtirokchiga bitta qator.</summary>
public sealed class Response
{
    public long Id { get; set; }
    public string InteractionId { get; set; } = "";
    public Guid ParticipantId { get; set; }
    public int? Value { get; set; }
    public string? Text { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class Question
{
    public long Id { get; set; }
    public string InteractionId { get; set; } = "";
    public Guid ParticipantId { get; set; }
    public string Text { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public bool Answered { get; set; }
    public bool Hidden { get; set; }
}

public sealed class QuestionVote
{
    public long QuestionId { get; set; }
    public Guid ParticipantId { get; set; }
}

/// <summary>Savol ovoz berish uchun yopilganmi.</summary>
public sealed class InteractionState
{
    public string Id { get; set; } = "";
    public bool IsOpen { get; set; } = true;
}

public sealed class AppSetting
{
    public string Key { get; set; } = "";
    public string? Value { get; set; }
}

/// <summary>Tahrirlash rejimida o'zgartirilgan slayd matni. Kalit: "&lt;slayd&gt;:&lt;matn bloki tartibi&gt;".</summary>
public sealed class SlideEdit
{
    public string Key { get; set; } = "";
    public string Html { get; set; } = "";
    public DateTime UpdatedAt { get; set; }
}

/// <summary>Tahrirlash rejimida yuklangan surat (masalan, shaxs portreti). Slot — slayddagi joy nomi.</summary>
public sealed class Photo
{
    public string Slot { get; set; } = "";
    public string ContentType { get; set; } = "";
    public byte[] Data { get; set; } = [];
    public long Version { get; set; }
}

/// <summary>Muharrirda yaratilgan taqdimot. Code — tomoshabinlar kiradigan 6 xonali kod.</summary>
public sealed class Deck
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Code { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    /// <summary>Anonim so'rovnoma: F.I.Sh. so'ralmaydi, har kim savollarni o'zi varaqlab o'tadi.</summary>
    public bool Anonymous { get; set; }
}

/// <summary>Taqdimot slaydi. Kind — turi (image, text, poll, quiz, scale, wordcloud, qa, open); Data — mazmuni (JSON).</summary>
public sealed class DeckSlide
{
    public long Id { get; set; }
    public string DeckId { get; set; } = "";
    public int Pos { get; set; }
    public string Kind { get; set; } = "";
    public string Data { get; set; } = "{}";
}

public sealed class DeckImage
{
    public Guid Id { get; set; }
    public string DeckId { get; set; } = "";
    public string ContentType { get; set; } = "";
    public byte[] Data { get; set; } = [];
}

/// <summary>Taqdimotga telefondan ulangan ishtirokchining F.I.Sh. (ulanishda bir marta so'raladi).</summary>
public sealed class DeckParticipant
{
    public string DeckId { get; set; } = "";
    public Guid ParticipantId { get; set; }
    public string Name { get; set; } = "";
    public DateTime CreatedAt { get; set; }
}

public sealed class LiveDb(DbContextOptions<LiveDb> options) : DbContext(options)
{
    public const string ActiveKey = "active";

    public DbSet<Deck> Decks => Set<Deck>();
    public DbSet<DeckSlide> DeckSlides => Set<DeckSlide>();
    public DbSet<DeckImage> DeckImages => Set<DeckImage>();
    public DbSet<DeckParticipant> DeckParticipants => Set<DeckParticipant>();

    public DbSet<Photo> Photos => Set<Photo>();

    public DbSet<SlideEdit> SlideEdits => Set<SlideEdit>();

    public DbSet<Response> Responses => Set<Response>();
    public DbSet<Question> Questions => Set<Question>();
    public DbSet<QuestionVote> QuestionVotes => Set<QuestionVote>();
    public DbSet<InteractionState> InteractionStates => Set<InteractionState>();
    public DbSet<AppSetting> Settings => Set<AppSetting>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Response>(e =>
        {
            e.Property(x => x.InteractionId).HasMaxLength(64);
            e.Property(x => x.Text).HasMaxLength(64);
            e.HasIndex(x => new { x.InteractionId, x.ParticipantId });
        });
        b.Entity<Question>(e =>
        {
            e.Property(x => x.InteractionId).HasMaxLength(64);
            e.Property(x => x.Text).HasMaxLength(700);
            e.HasIndex(x => x.InteractionId);
        });
        b.Entity<QuestionVote>().HasKey(x => new { x.QuestionId, x.ParticipantId });
        b.Entity<InteractionState>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(64);
        });
        b.Entity<AppSetting>(e =>
        {
            e.HasKey(x => x.Key);
            e.Property(x => x.Key).HasMaxLength(64);
            e.Property(x => x.Value).HasMaxLength(256);
        });
        b.Entity<Photo>(e =>
        {
            e.HasKey(x => x.Slot);
            e.Property(x => x.Slot).HasMaxLength(32);
            e.Property(x => x.ContentType).HasMaxLength(32);
        });
        b.Entity<Deck>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(16);
            e.Property(x => x.Title).HasMaxLength(200);
            e.Property(x => x.Code).HasMaxLength(8);
            e.HasIndex(x => x.Code).IsUnique();
        });
        b.Entity<DeckSlide>(e =>
        {
            e.Property(x => x.DeckId).HasMaxLength(16);
            e.Property(x => x.Kind).HasMaxLength(16);
            e.HasIndex(x => new { x.DeckId, x.Pos });
        });
        b.Entity<DeckImage>(e =>
        {
            e.Property(x => x.DeckId).HasMaxLength(16);
            e.Property(x => x.ContentType).HasMaxLength(32);
            e.HasIndex(x => x.DeckId);
        });
        b.Entity<DeckParticipant>(e =>
        {
            e.HasKey(x => new { x.DeckId, x.ParticipantId });
            e.Property(x => x.DeckId).HasMaxLength(16);
            e.Property(x => x.Name).HasMaxLength(120);
        });
        b.Entity<SlideEdit>(e =>
        {
            e.HasKey(x => x.Key);
            e.Property(x => x.Key).HasMaxLength(32);
            e.Property(x => x.Html).HasMaxLength(8000);
        });
    }

    /// <summary>Baza tayyor bo'lguncha kutadi va jadvallarni yaratadi.</summary>
    public static async Task InitAsync(IServiceProvider services, ILogger log)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                using var scope = services.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<LiveDb>();
                await db.Database.EnsureCreatedAsync();
                // Takliflar savollardan uzunroq: mavjud bazada ustunni kengaytiramiz (takror ishlasa zarari yo'q).
                await db.Database.ExecuteSqlRawAsync("""ALTER TABLE "Questions" ALTER COLUMN "Text" TYPE character varying(700);""");
                // Oldin yaratilgan bazada EnsureCreated yangi jadval qo'shmaydi — qo'lda qo'shamiz.
                await db.Database.ExecuteSqlRawAsync("""
                    CREATE TABLE IF NOT EXISTS "SlideEdits" (
                        "Key" character varying(32) NOT NULL PRIMARY KEY,
                        "Html" character varying(8000) NOT NULL,
                        "UpdatedAt" timestamp with time zone NOT NULL)
                    """);
                await db.Database.ExecuteSqlRawAsync("""
                    CREATE TABLE IF NOT EXISTS "Photos" (
                        "Slot" character varying(32) NOT NULL PRIMARY KEY,
                        "ContentType" character varying(32) NOT NULL,
                        "Data" bytea NOT NULL,
                        "Version" bigint NOT NULL)
                    """);
                await db.Database.ExecuteSqlRawAsync("""
                    CREATE TABLE IF NOT EXISTS "Decks" (
                        "Id" character varying(16) NOT NULL PRIMARY KEY,
                        "Title" character varying(200) NOT NULL,
                        "Code" character varying(8) NOT NULL,
                        "CreatedAt" timestamp with time zone NOT NULL,
                        "UpdatedAt" timestamp with time zone NOT NULL);
                    CREATE UNIQUE INDEX IF NOT EXISTS "IX_Decks_Code" ON "Decks" ("Code");
                    CREATE TABLE IF NOT EXISTS "DeckSlides" (
                        "Id" bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
                        "DeckId" character varying(16) NOT NULL,
                        "Pos" integer NOT NULL,
                        "Kind" character varying(16) NOT NULL,
                        "Data" text NOT NULL);
                    CREATE INDEX IF NOT EXISTS "IX_DeckSlides_DeckId_Pos" ON "DeckSlides" ("DeckId", "Pos");
                    CREATE TABLE IF NOT EXISTS "DeckImages" (
                        "Id" uuid NOT NULL PRIMARY KEY,
                        "DeckId" character varying(16) NOT NULL,
                        "ContentType" character varying(32) NOT NULL,
                        "Data" bytea NOT NULL);
                    CREATE INDEX IF NOT EXISTS "IX_DeckImages_DeckId" ON "DeckImages" ("DeckId");
                    CREATE TABLE IF NOT EXISTS "DeckParticipants" (
                        "DeckId" character varying(16) NOT NULL,
                        "ParticipantId" uuid NOT NULL,
                        "Name" character varying(120) NOT NULL,
                        "CreatedAt" timestamp with time zone NOT NULL,
                        PRIMARY KEY ("DeckId", "ParticipantId"));
                    """);
                await db.Database.ExecuteSqlRawAsync("""ALTER TABLE "Decks" ADD COLUMN IF NOT EXISTS "Anonymous" boolean NOT NULL DEFAULT false;""");
                return;
            }
            catch (Exception e) when (attempt < 30)
            {
                log.LogWarning("Baza hali tayyor emas ({Attempt}): {Message}", attempt, e.Message);
                await Task.Delay(TimeSpan.FromSeconds(2));
            }
        }
    }
}
