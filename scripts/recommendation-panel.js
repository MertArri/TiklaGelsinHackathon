/* ───────────────────────────────────────────────────
   Sana Uyumlu Topluluklar
   – renders community suggestions inside the Community screen only
   – uses existing match engine data from window.recommendations
   ─────────────────────────────────────────────────── */

/* ── Aggregate shared signals from top matches ── */
function aggregateSignals(topMatches, currentProfile) {
  const shared = {
    interests: new Set(),
    brands: new Set(),
    categories: new Set(),
    sameDistrict: false,
    similarHour: false,
    similarGroupBehavior: false,
    matchCount: topMatches.length,
    avgScore: 0
  };

  let totalScore = 0;

  for (const match of topMatches) {
    totalScore += match.score;
    for (const reason of match.reasons) {
      if (reason.includes("ortak ilgi alanı"))     shared.interests.add(reason);
      if (reason.includes("aynı favori marka"))    shared.brands.add(reason.split(": ")[1] || "");
      if (reason.includes("aynı favori kategori")) shared.categories.add(reason.split(": ")[1] || "");
      if (reason.includes("aynı bölgede"))         shared.sameDistrict = true;
      if (reason.includes("benzer sipariş saati")) shared.similarHour = true;
      if (reason.includes("grup siparişi"))        shared.similarGroupBehavior = true;
    }
  }

  shared.avgScore = topMatches.length ? Math.round(totalScore / topMatches.length) : 0;
  return shared;
}

/* ── Generate community suggestions from match data ── */
function buildCommunities(topMatches, currentProfile, allProfiles) {
  const communities = [];
  const district = currentProfile.district || "";
  const hour = currentProfile.most_active_hour;
  const hourLabel = hour != null ? hour + ":00" : null;

  const matchedIds = topMatches.map(m => m.target_user_id);

  // 1. Brand-based community
  const sharedBrands = new Map();
  for (const match of topMatches) {
    for (const reason of match.reasons) {
      if (reason.includes("aynı favori marka")) {
        const brand = reason.split(": ")[1] || "";
        if (brand) {
          if (!sharedBrands.has(brand)) sharedBrands.set(brand, []);
          sharedBrands.get(brand).push(match.target_user_id);
        }
      }
    }
  }
  for (const [brand, memberIds] of sharedBrands) {
    communities.push({
      icon: "🍔",
      name: brand + " Severler" + (district ? " — " + district : ""),
      description: brand + " favori markanız olan kullanıcılarla grup siparişi fırsatı.",
      members: memberIds.length + 1,
      tags: ["Ortak Marka", brand],
      score: Math.round(topMatches.find(m => memberIds.includes(m.target_user_id))?.score || 0)
    });
  }

  // 2. Category-based community
  const sharedCats = new Map();
  for (const match of topMatches) {
    for (const reason of match.reasons) {
      if (reason.includes("aynı favori kategori")) {
        const cat = reason.split(": ")[1] || "";
        if (cat) {
          if (!sharedCats.has(cat)) sharedCats.set(cat, []);
          sharedCats.get(cat).push(match.target_user_id);
        }
      }
    }
  }
  for (const [cat, memberIds] of sharedCats) {
    const catName = cat.charAt(0).toUpperCase() + cat.slice(1);
    communities.push({
      icon: "🍽️",
      name: catName + " Tutkunları",
      description: catName + " kategorisini seven kullanıcılarla ortak sipariş topluluğu.",
      members: memberIds.length + 1,
      tags: ["Ortak Kategori", catName],
      score: Math.round(topMatches.find(m => memberIds.includes(m.target_user_id))?.score || 0)
    });
  }

  // 3. District + time community
  const sameDistrictMatches = topMatches.filter(m =>
    m.reasons.some(r => r.includes("aynı bölgede"))
  );
  if (sameDistrictMatches.length > 0 && district) {
    const timeTag = hourLabel ? "Akşam Yemekçileri" : "Yemek Topluluğu";
    communities.push({
      icon: "📍",
      name: district + " " + timeTag,
      description: district + " bölgesinde" +
        (hourLabel ? " " + hourLabel + " civarı" : "") +
        " aktif olan kullanıcılarla buluşma fırsatı.",
      members: sameDistrictMatches.length + 1,
      tags: ["Aynı Bölge", district],
      score: Math.round(
        sameDistrictMatches.reduce((s, m) => s + m.score, 0) / sameDistrictMatches.length
      )
    });
  }

  // 4. Interest-based community
  const interestMatches = topMatches.filter(m =>
    m.reasons.some(r => r.includes("ortak ilgi alanı"))
  );
  if (interestMatches.length > 0) {
    const myInterests = new Set(currentProfile.interests || []);
    const sharedInterestNames = new Set();
    for (const uid of interestMatches.map(m => m.target_user_id)) {
      const p = allProfiles[uid];
      if (p && p.interests) {
        for (const i of p.interests) {
          if (myInterests.has(i)) sharedInterestNames.add(i);
        }
      }
    }
    const interestList = [...sharedInterestNames].slice(0, 3);
    const label = interestList.map(i => i.charAt(0).toUpperCase() + i.slice(1)).join(" & ");

    communities.push({
      icon: "✨",
      name: (label || "Ortak İlgi") + " Topluluğu",
      description: "Ortak ilgi alanlarınıza göre oluşturulmuş sosyal yemek grubu.",
      members: interestMatches.length + 1,
      tags: interestList.length ? interestList.map(i => i.charAt(0).toUpperCase() + i.slice(1)) : ["Ortak İlgi"],
      score: Math.round(
        interestMatches.reduce((s, m) => s + m.score, 0) / interestMatches.length
      )
    });
  }

  // De-duplicate by name, keep highest score
  const seen = new Map();
  for (const c of communities) {
    if (!seen.has(c.name) || seen.get(c.name).score < c.score) {
      seen.set(c.name, c);
    }
  }

  return [...seen.values()].sort((a, b) => b.score - a.score);
}

/* ── Render a single community card ── */
function renderCommunityCard(community, index) {
  const tagsHTML = community.tags
    .map(
      t => `<span style="
        display:inline-block;
        padding:4px 10px;
        border-radius:999px;
        background:#fef2f2;
        color:#E03434;
        font-size:10px;
        font-weight:700;
        margin:0 4px 4px 0;
      ">${t}</span>`
    )
    .join("");

  // Store community data on window for modal access
  if (!window._communityCards) window._communityCards = [];
  window._communityCards[index] = community;

  return `
    <div style="
      background:#fff;
      border:1px solid #eee;
      border-radius:16px;
      padding:18px;
      box-shadow:0 2px 8px rgba(0,0,0,0.04);
      display:flex;
      flex-direction:column;
      justify-content:space-between;
    ">
      <div>
        <div style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">
          <span style="
            display:inline-flex;
            align-items:center;
            justify-content:center;
            width:38px; height:38px;
            border-radius:12px;
            background:#fef2f2;
            font-size:20px;
          ">${community.icon}</span>
          <div style="flex:1; min-width:0;">
            <div style="font-size:15px; font-weight:800; color:#222; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${community.name}
            </div>
            <div style="font-size:11px; color:#999; margin-top:1px;">
              ${community.members} uyumlu üye
            </div>
          </div>
          ${community.score > 0 ? `
          <div style="
            background:#E03434;
            color:#fff;
            border-radius:10px;
            padding:6px 10px;
            text-align:center;
            min-width:44px;
          ">
            <div style="font-size:14px; font-weight:800; line-height:1;">${community.score}</div>
            <div style="font-size:9px; opacity:0.85; margin-top:1px;">skor</div>
          </div>` : ""}
        </div>

        <p style="font-size:12px; color:#666; line-height:1.5; margin:0 0 10px 0;">
          ${community.description}
        </p>

        <div style="margin-bottom:14px;">${tagsHTML}</div>
      </div>

      <button onclick="openCommunityJoinModal(window._communityCards[${index}])" style="
        width:100%;
        padding:11px 0;
        background:#E03434;
        color:#fff;
        border:none;
        border-radius:12px;
        font-size:13px;
        font-weight:800;
        cursor:pointer;
        transition:background .15s;
      " onmouseenter="this.style.background='#c62828'"
         onmouseleave="this.style.background='#E03434'"
      >Topluluğa Katıl</button>
    </div>
  `;
}

/* ── Render the full communities section ── */
function renderCommunitiesSection(communities) {
  if (!communities.length) {
    return `
      <div style="
        margin-top:20px;
        background:#fff;
        border:1px solid #eee;
        border-radius:18px;
        padding:22px;
        box-shadow:0 2px 12px rgba(0,0,0,0.04);
      ">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
          <span style="
            display:inline-flex; align-items:center; justify-content:center;
            width:32px; height:32px; border-radius:10px;
            background:linear-gradient(135deg, #E03434, #ff6b6b);
            font-size:16px;
          ">👥</span>
          <h3 style="font-size:18px; font-weight:800; color:#222; margin:0;">
            Sana Uyumlu Topluluklar
          </h3>
        </div>
        <p style="font-size:13px; color:#888; line-height:1.5; margin:0;">
          Şu an yeterli sosyal eşleşme sinyali bulunmuyor. Daha fazla sipariş davranışı oluştukça uyumlu topluluklar burada görünecek.
        </p>
      </div>
    `;
  }

  window._communityCards = [];
  const cards = communities.map((c, i) => renderCommunityCard(c, i)).join("");

  return `
    <div style="
      margin-top:20px;
      background:#fff;
      border:1px solid #eee;
      border-radius:18px;
      padding:22px;
      box-shadow:0 2px 12px rgba(0,0,0,0.04);
    ">
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
        <span style="
          display:inline-flex; align-items:center; justify-content:center;
          width:32px; height:32px; border-radius:10px;
          background:linear-gradient(135deg, #E03434, #ff6b6b);
          font-size:16px;
        ">👥</span>
        <h3 style="font-size:18px; font-weight:800; color:#222; margin:0;">
          Sana Uyumlu Topluluklar
        </h3>
      </div>
      <p style="font-size:13px; color:#888; line-height:1.5; margin:0 0 16px 0;">
        Sipariş alışkanlıkların ve ilgi alanlarına göre sana özel oluşturulan topluluklar.
      </p>

      <div style="
        display:grid;
        grid-template-columns:repeat(auto-fit, minmax(250px, 1fr));
        gap:14px;
      ">
        ${cards}
      </div>
    </div>
  `;
}

/* ── Main render — communities only, inside #screen-community ── */
function renderMatchedCommunities() {
  const currentUserId = window.currentUserId || "u1";

  // Mount point: inside the community screen, after communityAiSmartHost
  let mount = document.getElementById("matchedCommunitiesMount");
  if (!mount) {
    const anchor = document.getElementById("communityAiSmartHost");
    if (!anchor || !anchor.parentNode) return;
    mount = document.createElement("div");
    mount.id = "matchedCommunitiesMount";
    anchor.parentNode.insertBefore(mount, anchor.nextSibling);
  }

  // No data yet — show fallback
  if (!window.recommendations || !window.userProfiles) {
    mount.innerHTML = renderCommunitiesSection([]);
    return;
  }

  const currentProfile = window.userProfiles[currentUserId];
  const recs = (window.recommendations[currentUserId] || []).slice(0, 3);

  if (!currentProfile || recs.length === 0) {
    mount.innerHTML = renderCommunitiesSection([]);
    return;
  }

  const communities = buildCommunities(recs, currentProfile, window.userProfiles);
  mount.innerHTML = renderCommunitiesSection(communities);
}

/* ── Clean up old notification mount if it exists ── */
function removeOldNotificationMount() {
  const old = document.getElementById("recommendationMount");
  if (old) old.remove();
}

/* ── Bootstrap ── */
window.addEventListener("load", () => {
  setTimeout(() => {
    removeOldNotificationMount();
    renderMatchedCommunities();
  }, 300);
});
