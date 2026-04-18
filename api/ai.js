import Anthropic from "@anthropic-ai/sdk";

// API key'i Vercel Environment Variables'dan okur (ANTHROPIC_API_KEY)
const client = new Anthropic();

export default async function handler(req, res) {
  // CORS — frontend aynı domain'den çağırıyor
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Yalnızca POST destekleniyor" });
  }

  const { type, currentUser, targetPerson, score } = req.body;

  if (!type || !currentUser || !targetPerson) {
    return res.status(400).json({ error: "Eksik parametreler" });
  }

  try {
    // ─── 1. KULLANICI EŞLEŞTİRME AÇIKLAMASI ────────────────────────────────
    // "Neden önerildi?" butonuna basıldığında çağrılır
    if (type === "match_explanation") {
      const sharedInterests = (targetPerson.tags || []).filter((tag) =>
        (currentUser.interests || []).includes(tag)
      );

      const prompt = `Sen Tıkla Gelsin adlı sosyal yemek uygulamasının yapay zeka asistanısın.
İki kullanıcının profilini inceleyip neden iyi bir eşleşme olduklarını açıkla.

MEVCUT KULLANICI:
- İsim: ${currentUser.name}
- İlgi alanları: ${(currentUser.interests || []).join(", ")}
- Favori markalar: ${(currentUser.favoriteBrands || []).join(", ")}
- Aktif saatler: ${(currentUser.activeWindows || []).join(", ")}

ÖNERİLEN KİŞİ/GRUP:
- İsim: ${targetPerson.name}
- Tür: ${targetPerson.type === "group" ? "Grup planı" : "Bireysel plan"}
- İlgi alanları: ${(targetPerson.tags || []).join(", ")}
- Restoran: ${targetPerson.inviteRestaurant}
- Plan saati: ${targetPerson.inviteTime}
- Bölge: ${targetPerson.district}
- Plan notu: ${targetPerson.pref}

Uyum skoru: %${score}
Ortak ilgi alanları: ${sharedInterests.join(", ") || "Henüz belirlenmedi"}

Görev: 2-3 cümlelik, samimi ve motive edici Türkçe bir açıklama yaz.
- Neden bu kişi/grupla buluşmak güzel bir fikir olduğunu anlat
- Ortak ilgi alanlarını vurgula
- Çok resmi olma, arkadaşça konuş
- Emoji kullanabilirsin`;

      const response = await client.messages.create({
        model: "claude-opus-4-6",
        max_tokens: 300,
        messages: [{ role: "user", content: prompt }],
      });

      const text = response.content.find((b) => b.type === "text")?.text ?? "";
      return res.status(200).json({ explanation: text });
    }

    // ─── 2. KİŞİSELLEŞTİRİLMİŞ DAVET MESAJI ───────────────────────────────
    // "Plana Katıl" veya "Ismarla" modal açılınca çağrılır
    if (type === "invite_message") {
      const sharedInterests = (targetPerson.tags || []).filter((tag) =>
        (currentUser.interests || []).includes(tag)
      );

      const prompt = `Sen Tıkla Gelsin uygulamasının yapay zeka asistanısın.
${currentUser.name} adlı kullanıcı, ${targetPerson.name} kişisine ${targetPerson.inviteRestaurant} restoranı için topluluk planı daveti gönderiyor.

Ortak ilgi alanları: ${sharedInterests.join(", ") || "yemek keyfi"}
Plan saati: ${targetPerson.inviteTime}

Görev: 1-2 cümlelik, samimi ve Türkçe bir davet mesajı yaz.
Mesaj doğrudan karşı tarafa hitap etmeli (sen/siz).
Çok uzun olmasın, sıcak ve samimi olsun.`;

      const response = await client.messages.create({
        model: "claude-opus-4-6",
        max_tokens: 150,
        messages: [{ role: "user", content: prompt }],
      });

      const text = response.content.find((b) => b.type === "text")?.text ?? "";
      return res.status(200).json({ message: text });
    }

    // ─── 3. AKTİF SAAT ÖNERİSİ ─────────────────────────────────────────────
    // AI Insights panelindeki zamanlama widgetı için
    if (type === "timing_insight") {
      const prompt = `Sen Tıkla Gelsin uygulamasının yapay zeka asistanısın.
Kullanıcı profili:
- İsim: ${currentUser.name}
- Aktif saatler: ${(currentUser.activeWindows || []).join(", ")}
- Favori markalar: ${(currentUser.favoriteBrands || []).join(", ")}
- Bu haftaki sipariş sayısı: ${currentUser.pickupOrdersLast7d || 0}

Şu an saat: ${new Date().getHours()}:00

Görev: Bu kullanıcı için kısa (1 cümle) ve özgün bir sipariş zamanlama önerisi yaz.
Türkçe olsun, kişiselleştirilmiş ve pratik olsun.`;

      const response = await client.messages.create({
        model: "claude-opus-4-6",
        max_tokens: 100,
        messages: [{ role: "user", content: prompt }],
      });

      const text = response.content.find((b) => b.type === "text")?.text ?? "";
      return res.status(200).json({ insight: text });
    }

    return res.status(400).json({ error: "Bilinmeyen istek tipi: " + type });
  } catch (err) {
    console.error("Claude API hatası:", err);
    return res.status(500).json({ error: "AI servisi şu an kullanılamıyor" });
  }
}
