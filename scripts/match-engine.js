function getOverlapCount(arr1 = [], arr2 = []) {
  const set2 = new Set(arr2);
  return arr1.filter(item => set2.has(item)).length;
}

function calculateHourSimilarity(hour1, hour2) {
  if (hour1 == null || hour2 == null) return 0;

  const h1 = Number(hour1);
  const h2 = Number(hour2);
  const diff = Math.abs(h1 - h2);

  if (diff === 0) return 1.0;
  if (diff === 1) return 0.8;
  if (diff === 2) return 0.6;
  if (diff === 3) return 0.4;
  return 0.1;
}

function calculateRatioSimilarity(r1, r2) {
  const diff = Math.abs((r1 || 0) - (r2 || 0));
  return Math.max(0, 1 - diff);
}

function calculateSpendSimilarity(s1, s2) {
  const a = Number(s1 || 0);
  const b = Number(s2 || 0);

  if (a === 0 && b === 0) return 1;

  const maxVal = Math.max(a, b);
  const diff = Math.abs(a - b);

  return Math.max(0, 1 - diff / maxVal);
}

function buildMatchResult(profileA, profileB) {
  const sharedInterests = getOverlapCount(profileA.interests, profileB.interests);
  const sameBrand = profileA.favorite_brand && profileA.favorite_brand === profileB.favorite_brand ? 1 : 0;
  const sameCategory = profileA.favorite_category && profileA.favorite_category === profileB.favorite_category ? 1 : 0;
  const sameDistrict = profileA.district && profileA.district === profileB.district ? 1 : 0;

  const hourSimilarity = calculateHourSimilarity(profileA.most_active_hour, profileB.most_active_hour);
  const singleMenuSimilarity = calculateRatioSimilarity(profileA.single_menu_ratio, profileB.single_menu_ratio);
  const groupOrderSimilarity = calculateRatioSimilarity(profileA.group_order_ratio, profileB.group_order_ratio);
  const spendSimilarity = calculateSpendSimilarity(profileA.average_spend, profileB.average_spend);

  const normalizedInterestScore = Math.min(sharedInterests / 3, 1);

  const score =
    normalizedInterestScore * 25 +
    sameBrand * 15 +
    sameCategory * 15 +
    sameDistrict * 10 +
    hourSimilarity * 15 +
    singleMenuSimilarity * 10 +
    groupOrderSimilarity * 5 +
    spendSimilarity * 5;

  const reasons = [];

  if (sharedInterests > 0) {
    reasons.push(`${sharedInterests} ortak ilgi alanı`);
  }

  if (sameBrand) {
    reasons.push(`aynı favori marka: ${profileA.favorite_brand}`);
  }

  if (sameCategory) {
    reasons.push(`aynı favori kategori: ${profileA.favorite_category}`);
  }

  if (sameDistrict) {
    reasons.push(`aynı bölgede aktifler`);
  }

  if (hourSimilarity >= 0.8) {
    reasons.push(`benzer sipariş saati`);
  }

  if (singleMenuSimilarity >= 0.8) {
    reasons.push(`tek menü alışkanlığı yakın`);
  }

  if (groupOrderSimilarity >= 0.8) {
    reasons.push(`grup siparişi davranışı yakın`);
  }

  return {
    user_a: profileA.user_id,
    user_b: profileB.user_id,
    name_a: profileA.name,
    name_b: profileB.name,
    score: Math.round(score),
    reasons
  };
}

function buildAllMatches(userProfiles) {
  const profileList = Object.values(userProfiles);
  const allMatches = [];

  for (let i = 0; i < profileList.length; i++) {
    for (let j = i + 1; j < profileList.length; j++) {
      const match = buildMatchResult(profileList[i], profileList[j]);
      allMatches.push(match);
    }
  }

  return allMatches.sort((a, b) => b.score - a.score);
}

function buildRecommendationsForEachUser(userProfiles) {
  const profileList = Object.values(userProfiles);
  const recommendations = {};

  for (const currentUser of profileList) {
    const matches = [];

    for (const otherUser of profileList) {
      if (currentUser.user_id === otherUser.user_id) continue;

      const result = buildMatchResult(currentUser, otherUser);
      matches.push({
        target_user_id: otherUser.user_id,
        target_name: otherUser.name,
        score: result.score,
        reasons: result.reasons
      });
    }

    recommendations[currentUser.user_id] = matches.sort((a, b) => b.score - a.score);
  }

  return recommendations;
}

function runMatchEngine() {
  if (!window.userProfiles) {
    console.warn("userProfiles henüz hazır değil.");
    return;
  }

  const allMatches = buildAllMatches(window.userProfiles);
  const recommendations = buildRecommendationsForEachUser(window.userProfiles);

  window.allMatches = allMatches;
  window.recommendations = recommendations;

  console.log("Tüm eşleşmeler:", allMatches);
  console.log("Kullanıcı bazlı öneriler:", recommendations);
}

window.addEventListener("load", () => {
  setTimeout(runMatchEngine, 200);
});