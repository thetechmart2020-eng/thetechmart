// Data access layer backed by Supabase (Postgres). Postgres columns are snake_case
// by convention; everything here maps to/from the camelCase shape the rest of the
// app (and the frontend JS, unchanged) already expects — so this is the only file
// that needs to know about the underlying column names.
const { supabase } = require('./lib/supabase');

function check(error) {
  if (error) throw new Error(error.message);
}

// ---------- category fallback ----------
// If the products table has no `category` column yet (migration_003 / 007 not run),
// or a row's category is empty, work it out from the brand/model so laptops,
// consoles and accessories don't all show up under "Phones". Once the column is
// filled in (via the CSV `category` column or the SQL in migration_007), the stored
// value always wins and this is never used.
function inferCategory(r) {
  const brand = String(r.brand || '').toLowerCase();
  const model = String(r.model || '').toLowerCase();
  if (brand === 'generic' || /charger|cable|case\b|cover|dock|controller|hdmi|earphone|adapter|screen protector/.test(model)) return 'Accessories';
  if (/airpods|earbuds|buds|headphone|speaker|soundbar|\bjbl\b|beats/.test(model)) return 'Audio';
  if (/ipad|galaxy tab|\btab [as]\d|matepad/.test(model)) return 'Tablets';
  if (/macbook|thinkpad|ideapad|inspiron|latitude|elitebook|pavilion|probook|vivobook|zenbook|\brog\b|legion|chromebook|laptop|notebook|\bxps\b/.test(model)
    || ['hp', 'dell', 'lenovo', 'acer', 'msi'].includes(brand) || (brand === 'asus' && !/phone/.test(model))) return 'Laptops';
  if (brand === 'nintendo' || /playstation|\bps[2-5]\b|xbox|steam deck/.test(model)) return 'Consoles';
  return 'Phones';
}

// ---------- mappers ----------
const productOut = (r) => ({
  id: r.id, brand: r.brand, model: r.model, category: r.category || inferCategory(r), price: Number(r.price), condition: r.condition,
  storage: r.storage, color: r.color, stock: r.stock, imageUrl: r.image_url, images: r.images || [],
  active: r.active, sold: (r.stock || 0) < 1, createdAt: r.created_at
});
const offerOut = (r) => ({
  id: r.id, productId: r.product_id, productName: r.product_name, listPrice: Number(r.list_price),
  amount: Number(r.amount), name: r.name, phone: r.phone, email: r.email || '', message: r.message,
  status: r.status, quoteNumber: r.quote_number || '', quoteUrl: r.quote_url || '', referrerCode: r.referrer_code || '', createdAt: r.created_at
});
const tradeinOut = (r) => ({
  id: r.id, type: r.type, brand: r.brand, model: r.model, storage: r.storage, condition: r.condition,
  askingPrice: r.asking_price === null ? null : Number(r.asking_price), name: r.name, phone: r.phone,
  notes: r.notes, photos: r.photos || [], status: r.status, createdAt: r.created_at
});
const configOut = (r) => ({
  storeName: r.store_name, whatsappNumber: r.whatsapp_number, adminPassword: r.admin_password,
  contactEmail: r.contact_email || 'thetechmart2020@gmail.com',
  paymentSettings: r.payment_settings || { yoco: { enabled: false }, payjustnow: { enabled: false }, happypay: { enabled: false } }
});
const orderOut = (r) => ({
  id: r.id, type: r.type, source: r.source, sourceId: r.source_id, productId: r.product_id,
  customerName: r.customer_name, customerPhone: r.customer_phone, customerEmail: r.customer_email || '',
  deliveryAddress: r.delivery_address || {}, fulfillmentMethod: r.fulfillment_method || 'delivery',
  courier: r.courier || 'Courier Guy', trackingNumber: r.tracking_number || '',
  paymentMethod: r.payment_method || 'manual', paymentStatus: r.payment_status || 'pending',
  paymentRef: r.payment_ref || '', checkoutChannel: r.checkout_channel || 'whatsapp',
  quoteNumber: r.quote_number || '', quoteUrl: r.quote_url || '',
  invoiceNumber: r.invoice_number || '', invoiceUrl: r.invoice_url || '',
  amount: Number(r.amount),
  referrerCode: r.referrer_code || '', referralStatus: r.referral_status || '',
  referralProfit: r.referral_profit == null ? null : Number(r.referral_profit), referralPayout: r.referral_payout == null ? null : Number(r.referral_payout),
  referralConfirmedAt: r.referral_confirmed_at || null, referralPaidAt: r.referral_paid_at || null,
  status: r.status, notes: r.notes, createdAt: r.created_at, updatedAt: r.updated_at
});

// ---------- config ----------
async function getConfig() {
  const { data, error } = await supabase.from('config').select('*').eq('id', 1).single();
  check(error);
  return configOut(data);
}
async function updateConfig(patch) {
  const row = {};
  if (patch.storeName !== undefined) row.store_name = patch.storeName;
  if (patch.whatsappNumber !== undefined) row.whatsapp_number = patch.whatsappNumber;
  if (patch.adminPassword !== undefined) row.admin_password = patch.adminPassword;
  if (patch.contactEmail !== undefined) row.contact_email = patch.contactEmail;
  if (patch.paymentSettings !== undefined) row.payment_settings = patch.paymentSettings;
  const { data, error } = await supabase.from('config').update(row).eq('id', 1).select().single();
  check(error);
  return configOut(data);
}

// Compare-and-swap used by the one-time plaintext -> hash upgrade: only writes if the stored
// value is still exactly what the login just verified, so it can never overwrite a password
// the owner changed in the meantime. Returns true when the row was updated.
async function upgradeAdminPassword(expectedStored, newHash) {
  const { data, error } = await supabase.from('config').update({ admin_password: newHash })
    .eq('id', 1).eq('admin_password', expectedStored).select('id');
  check(error);
  return Array.isArray(data) && data.length === 1;
}

// ---------- products ----------
async function listProducts({ activeOnly } = {}) {
  let q = supabase.from('products').select('*').order('created_at', { ascending: false });
  if (activeOnly) q = q.neq('active', false);
  const { data, error } = await q;
  check(error);
  return data.map(productOut);
}
async function getProduct(id) {
  const { data, error } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
  check(error);
  return data ? productOut(data) : null;
}
async function insertProduct(p) {
  const row = {
    brand: p.brand, model: p.model, category: p.category || 'Phones', price: p.price, condition: p.condition,
    storage: p.storage, color: p.color, stock: p.stock, image_url: p.imageUrl || null,
    images: p.images || (p.imageUrl ? [p.imageUrl] : []), active: true
  };
  const { data, error } = await supabase.from('products').insert(row).select().single();
  check(error);
  return productOut(data);
}
async function updateProduct(id, patch) {
  const row = {};
  if (patch.brand !== undefined) row.brand = patch.brand;
  if (patch.model !== undefined) row.model = patch.model;
  if (patch.category !== undefined) row.category = patch.category;
  if (patch.price !== undefined) row.price = patch.price;
  if (patch.condition !== undefined) row.condition = patch.condition;
  if (patch.storage !== undefined) row.storage = patch.storage;
  if (patch.color !== undefined) row.color = patch.color;
  if (patch.stock !== undefined) row.stock = patch.stock;
  if (patch.imageUrl !== undefined) row.image_url = patch.imageUrl;
  if (patch.images !== undefined) row.images = patch.images;
  if (patch.active !== undefined) row.active = patch.active;
  const { data, error } = await supabase.from('products').update(row).eq('id', id).select().maybeSingle();
  check(error);
  return data ? productOut(data) : null;
}
async function deleteProduct(id) {
  const { error } = await supabase.from('products').delete().eq('id', id);
  check(error);
}

// ---------- offers ----------
async function addOffer(o) {
  const row = {
    product_id: o.productId, product_name: o.productName, list_price: o.listPrice,
    amount: o.amount, name: o.name, phone: o.phone, email: o.email || '', message: o.message || '', status: 'pending'
  };
  if (o.referrerCode) row.referrer_code = o.referrerCode;
  let { data, error } = await supabase.from('offers').insert(row).select().single();
  if (error && row.referrer_code && /referrer_code/.test(error.message)) {   // migration 008 not run yet: save without the tag
    delete row.referrer_code; ({ data, error } = await supabase.from('offers').insert(row).select().single());
  }
  check(error);
  return offerOut(data);
}
async function getOffer(id) {
  const { data, error } = await supabase.from('offers').select('*').eq('id', id).maybeSingle();
  check(error);
  return data ? offerOut(data) : null;
}
async function listOffers() {
  const { data, error } = await supabase.from('offers').select('*').order('created_at', { ascending: false });
  check(error);
  return data.map(offerOut);
}
async function updateOfferStatus(id, status) {
  const { data, error } = await supabase.from('offers').update({ status }).eq('id', id).select().maybeSingle();
  check(error);
  return data ? offerOut(data) : null;
}
async function updateOfferDocs(id, { quoteNumber, quoteUrl }) {
  const row = {};
  if (quoteNumber !== undefined) row.quote_number = quoteNumber;
  if (quoteUrl !== undefined) row.quote_url = quoteUrl;
  const { data, error } = await supabase.from('offers').update(row).eq('id', id).select().maybeSingle();
  check(error);
  return data ? offerOut(data) : null;
}

// Accepting an offer: mark it accepted, create a "sale" order, and take one unit off
// stock (hiding the listing if that was the last one).
async function acceptOffer(id) {
  const { data: offerRow, error: offerErr } = await supabase.from('offers').update({ status: 'accepted' }).eq('id', id).select().maybeSingle();
  check(offerErr);
  if (!offerRow) return null;
  const offer = offerOut(offerRow);

  if (offer.productId) {
    const product = await getProduct(offer.productId);
    if (product) {
      // Stock hitting zero now shows as a "Sold" badge on the storefront instead
      // of hiding the listing — recently-sold devices are good social proof.
      // `active` stays reserved for the admin's own manual show/hide toggle.
      const nextStock = Math.max(0, (product.stock || 0) - 1);
      await updateProduct(product.id, { stock: nextStock });
    }
  }

  const order = await addOrder({
    type: 'sale', source: 'offer', sourceId: offer.id, productId: offer.productId,
    customerName: offer.name, customerPhone: offer.phone, amount: offer.amount,
    referrerCode: offer.referrerCode, notes: offer.message || ''
  });

  return { offer, order };
}

// ---------- trade-ins ----------
async function addTradein(t) {
  const row = {
    type: t.type, brand: t.brand, model: t.model, storage: t.storage || '', condition: t.condition || '',
    asking_price: t.askingPrice, name: t.name, phone: t.phone, notes: t.notes || '',
    photos: t.photos || [], status: 'pending'
  };
  const { data, error } = await supabase.from('tradeins').insert(row).select().single();
  check(error);
  return tradeinOut(data);
}
async function listTradeins() {
  const { data, error } = await supabase.from('tradeins').select('*').order('created_at', { ascending: false });
  check(error);
  return data.map(tradeinOut);
}
async function updateTradeinStatus(id, status) {
  const { data, error } = await supabase.from('tradeins').update({ status }).eq('id', id).select().maybeSingle();
  check(error);
  return data ? tradeinOut(data) : null;
}

// Accepting a trade-in/sell-in: mark it accepted and create a "purchase" order
// (the device coming in — no product_id yet since it isn't listed for sale until
// you add it as stock separately).
async function acceptTradein(id) {
  const { data: row, error } = await supabase.from('tradeins').update({ status: 'accepted' }).eq('id', id).select().maybeSingle();
  check(error);
  if (!row) return null;
  const tradein = tradeinOut(row);

  const order = await addOrder({
    type: 'purchase', source: 'tradein', sourceId: tradein.id, productId: null,
    customerName: tradein.name, customerPhone: tradein.phone, amount: tradein.askingPrice || 0,
    notes: `${tradein.brand} ${tradein.model} ${tradein.storage || ''} · ${tradein.condition || ''}`.trim()
  });

  return { tradein, order };
}

// ---------- CSV price-list sync ----------
// Upserts by (brand, model, storage, condition) — re-uploading the same CSV updates
// matching rows instead of creating duplicates.
async function syncProductsFromRows(rows) {
  const existing = await listProducts();
  const keyOf = (r) => `${r.brand}|${r.model}|${r.storage || ''}|${r.condition || ''}|${r.category || 'Phones'}`.toLowerCase();
  const existingByKey = new Map(existing.map((p) => [keyOf(p), p]));

  const toInsert = [];
  const updates = [];

  for (const row of rows) {
    const key = keyOf(row);
    const match = existingByKey.get(key);
    if (match) {
      updates.push(updateProduct(match.id, row));
    } else {
      toInsert.push({
        brand: row.brand, model: row.model, category: row.category || 'Phones', price: row.price, condition: row.condition,
        storage: row.storage, color: row.color, stock: row.stock, image_url: row.imageUrl || null, active: true
      });
    }
  }

  await Promise.all(updates);
  if (toInsert.length) {
    const { error } = await supabase.from('products').insert(toInsert);
    check(error);
  }

  return { added: toInsert.length, updated: updates.length };
}

// ---------- orders ----------
async function addOrder(o) {
  const row = {
    type: o.type, source: o.source, source_id: o.sourceId || null, product_id: o.productId || null,
    customer_name: o.customerName, customer_phone: o.customerPhone, customer_email: o.customerEmail || '',
    delivery_address: o.deliveryAddress || {}, fulfillment_method: o.fulfillmentMethod || 'delivery',
    courier: o.courier || 'Courier Guy', payment_method: o.paymentMethod || 'manual',
    payment_status: o.paymentStatus || 'pending', checkout_channel: o.checkoutChannel || 'whatsapp',
    amount: o.amount || 0, status: 'new', notes: o.notes || ''
  };
  if (o.referrerCode) row.referrer_code = o.referrerCode;
  let { data, error } = await supabase.from('orders').insert(row).select().single();
  if (error && row.referrer_code && /referrer_code/.test(error.message)) {   // migration 008 not run yet: save without the tag
    delete row.referrer_code; ({ data, error } = await supabase.from('orders').insert(row).select().single());
  }
  check(error);
  return orderOut(data);
}
async function getOrder(id) {
  const { data, error } = await supabase.from('orders').select('*').eq('id', id).maybeSingle();
  check(error);
  return data ? orderOut(data) : null;
}
async function listOrders() {
  const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
  check(error);
  return data.map(orderOut);
}
async function updateOrder(id, patch) {
  const row = { updated_at: new Date().toISOString() };
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.notes !== undefined) row.notes = patch.notes;
  if (patch.amount !== undefined) row.amount = patch.amount;
  if (patch.trackingNumber !== undefined) row.tracking_number = patch.trackingNumber;
  if (patch.paymentStatus !== undefined) row.payment_status = patch.paymentStatus;
  if (patch.paymentRef !== undefined) row.payment_ref = patch.paymentRef;
  if (patch.referralStatus !== undefined) row.referral_status = patch.referralStatus;
  if (patch.referralConfirmedAt !== undefined) row.referral_confirmed_at = patch.referralConfirmedAt;
  if (patch.referralProfit !== undefined) row.referral_profit = patch.referralProfit;
  if (patch.referralPayout !== undefined) row.referral_payout = patch.referralPayout;
  if (patch.referralPaidAt !== undefined) row.referral_paid_at = patch.referralPaidAt;
  if (patch.quoteNumber !== undefined) row.quote_number = patch.quoteNumber;
  if (patch.quoteUrl !== undefined) row.quote_url = patch.quoteUrl;
  if (patch.invoiceNumber !== undefined) row.invoice_number = patch.invoiceNumber;
  if (patch.invoiceUrl !== undefined) row.invoice_url = patch.invoiceUrl;
  const { data, error } = await supabase.from('orders').update(row).eq('id', id).select().maybeSingle();
  check(error);
  return data ? orderOut(data) : null;
}

// Order lookup by the short reference customers see (first 8 characters of the order id).
async function findOrdersByRef(prefix) {
  const p = String(prefix || '').toLowerCase();
  if (!/^[0-9a-f]{8}$/.test(p)) return [];
  const { data, error } = await supabase.from('orders').select('*')
    .gte('id', `${p}-0000-0000-0000-000000000000`).lte('id', `${p}-ffff-ffff-ffff-ffffffffffff`).limit(5);
  check(error);
  return (data || []).map(orderOut);
}

// ---------- referrers ----------
async function upsertReferrer({ code, name, phone }) {
  const { data, error } = await supabase.from('referrers').upsert({ code, name, phone }, { onConflict: 'code' }).select().single();
  check(error);
  return data;
}
async function getReferrer(code) {
  const { data, error } = await supabase.from('referrers').select('*').eq('code', code).maybeSingle();
  if (error) return null;   // table missing (migration 008 not run): treat as no referrer
  return data;
}
async function listReferrers() {
  const { data, error } = await supabase.from('referrers').select('*').order('created_at', { ascending: false });
  if (error) return [];
  return data;
}

// Counts of page views, WhatsApp clicks and offers for each [start, end) week (ISO strings).
async function getWeeklyEventCounts(weeks) {
  const countOf = async (type, w) => {
    const { count, error } = await supabase.from('events').select('*', { count: 'exact', head: true })
      .eq('type', type).gte('created_at', w.start).lt('created_at', w.end);
    check(error);
    return count || 0;
  };
  return Promise.all(weeks.map(async (w) => {
    const [pageViews, whatsapp, offers] = await Promise.all([countOf('page_view', w), countOf('whatsapp_click', w), countOf('offer_submitted', w)]);
    return { pageViews, whatsapp, offers };
  }));
}

// ---------- events (lightweight first-party analytics) ----------
async function logEvent({ type, path, productId }) {
  const { error } = await supabase.from('events').insert({ type, path: path || null, product_id: productId || null });
  check(error);
}
async function getAnalyticsSummary() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const countOf = async (type) => {
    const { count, error } = await supabase.from('events').select('*', { count: 'exact', head: true })
      .eq('type', type).gte('created_at', since);
    check(error);
    return count || 0;
  };

  const [pageViews, productViews, offersSubmitted, tradeinsSubmitted] = await Promise.all([
    countOf('page_view'), countOf('product_view'), countOf('offer_submitted'), countOf('tradein_submitted')
  ]);

  // Top viewed products: pull recent product_view events and tally in memory
  // (fine at small-business scale; a SQL view/RPC would be the move at higher volume).
  const { data: viewRows, error: viewErr } = await supabase
    .from('events').select('product_id').eq('type', 'product_view').gte('created_at', since)
    .not('product_id', 'is', null).limit(5000);
  check(viewErr);

  const tally = new Map();
  for (const r of viewRows) tally.set(r.product_id, (tally.get(r.product_id) || 0) + 1);
  const topIds = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const topProducts = [];
  for (const [productId, views] of topIds) {
    const p = await getProduct(productId);
    if (p) topProducts.push({ id: p.id, brand: p.brand, model: p.model, views });
  }

  return { pageViews, productViews, offersSubmitted, tradeinsSubmitted, topProducts };
}

module.exports = {
  getConfig, updateConfig, upgradeAdminPassword,
  listProducts, getProduct, insertProduct, updateProduct, deleteProduct, syncProductsFromRows,
  addOffer, getOffer, listOffers, updateOfferStatus, updateOfferDocs, acceptOffer,
  addTradein, listTradeins, updateTradeinStatus, acceptTradein,
  addOrder, getOrder, listOrders, updateOrder,
  upsertReferrer, getReferrer, listReferrers, findOrdersByRef, getWeeklyEventCounts,
  logEvent, getAnalyticsSummary
};
