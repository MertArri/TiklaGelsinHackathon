async function loadAppData() {
  try {
    const [usersRes, ordersRes, groupOrdersRes] = await Promise.all([
      fetch("./data/users.json"),
      fetch("./data/orders.json"),
      fetch("./data/group_orders.json")
    ]);

    if (!usersRes.ok || !ordersRes.ok || !groupOrdersRes.ok) {
      throw new Error("JSON dosyalarından biri okunamadı.");
    }

    const users = await usersRes.json();
    const orders = await ordersRes.json();
    const groupOrders = await groupOrdersRes.json();

    const appData = {
      users,
      orders,
      groupOrders
    };

    console.log("Yüklenen veriler:", appData);

    window.appData = appData;
    return appData;
  } catch (error) {
    console.error("Veri yükleme hatası:", error);
    return null;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  await loadAppData();
});