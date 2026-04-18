function getHourFromDate(dateString) {
  const date = new Date(dateString);
  return date.getHours();
}

function getTopKeyFromCounts(countMap) {
  let topKey = null;
  let topCount = -1;

  for (const [key, count] of Object.entries(countMap)) {
    if (count > topCount) {
      topKey = key;
      topCount = count;
    }
  }

  return topKey;
}

function safeRatio(part, total) {
  if (!total) return 0;
  return Number((part / total).toFixed(2));
}

function buildUserProfiles(users, orders) {
  const profiles = {};

  for (const user of users) {
    const userOrders = orders.filter(order => order.user_id === user.user_id);

    const brandCounts = {};
    const categoryCounts = {};
    const hourCounts = {};

    let singleMenuCount = 0;
    let groupOrderCount = 0;
    let totalSpend = 0;

    for (const order of userOrders) {
      brandCounts[order.brand] = (brandCounts[order.brand] || 0) + 1;
      categoryCounts[order.category] = (categoryCounts[order.category] || 0) + 1;

      const hour = getHourFromDate(order.order_time);
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;

      if (order.is_single_menu) singleMenuCount += 1;
      if (order.is_group_order) groupOrderCount += 1;

      totalSpend += Number(order.total_amount || 0);
    }

    const totalOrders = userOrders.length;
    const avgSpend = totalOrders ? Number((totalSpend / totalOrders).toFixed(2)) : 0;

    profiles[user.user_id] = {
      user_id: user.user_id,
      name: user.name,
      district: user.district,
      interests: user.interests || [],
      total_orders: totalOrders,
      single_menu_ratio: safeRatio(singleMenuCount, totalOrders),
      group_order_ratio: safeRatio(groupOrderCount, totalOrders),
      favorite_brand: getTopKeyFromCounts(brandCounts),
      favorite_category: getTopKeyFromCounts(categoryCounts),
      most_active_hour: getTopKeyFromCounts(hourCounts),
      average_spend: avgSpend,
      active_windows: user.active_windows || [],
      favorite_brands_from_profile: user.favorite_brands || [],
      favorite_categories_from_profile: user.favorite_categories || []
    };
  }

  return profiles;
}

function runFeatureBuilder() {
  if (!window.appData) {
    console.warn("appData henüz yüklenmedi.");
    return;
  }

  const { users, orders } = window.appData;
  const userProfiles = buildUserProfiles(users, orders);

  window.userProfiles = userProfiles;

  console.log("Kullanıcı profilleri:", userProfiles);
}

window.addEventListener("load", () => {
  setTimeout(runFeatureBuilder, 100);
});