package com.yigitmmc.runsavaslari;

import android.content.SharedPreferences;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import com.android.billingclient.api.*;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.nio.charset.StandardCharsets;

/** Explicit opt-in only. No interstitials, banner ads, simulated payments or local receipts. */
final class NativeCommerce {
    private static final List<String> SKUS = Arrays.asList("cosmetic_founder", "cosmetic_aurora", "staff_astral");
    private static final String TEST_REWARDED = "ca-app-pub-3940256099942544/5224354917";
    private final MainActivity activity;
    private ConsentInformation consent;
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private final Map<String, ProductDetails> products = new HashMap<>();
    private final SharedPreferences prefs;
    private BillingClient billing;
    private boolean adsReady, adsStarting, rewardBusy, billingConnecting, closed;
    private String audience, purchaseRequest;

    NativeCommerce(MainActivity activity) {
        this.activity = activity;
        prefs = activity.getSharedPreferences("rune_commerce", 0);
        audience = prefs.getString("audience", "unknown");
        // SDK initialization waits for an adult audience request from the neutral age screen.
    }
    private boolean adult() { return audience.equals("adult") && !closed; }
    private boolean verifierConfigured() { return BuildConfig.PURCHASE_VERIFIER_URL.startsWith("https://") && !BuildConfig.PURCHASE_VERIFIER_URL.contains("example."); }
    private String adUnit() { return BuildConfig.DEBUG ? TEST_REWARDED : BuildConfig.REWARDED_UNIT_ID; }
    private JSONObject status() throws Exception {
        return new JSONObject().put("platform", "android").put("audience", audience).put("adsAvailable", adult() && adsReady && !adUnit().isEmpty()).put("billingAvailable", adult() && verifierConfigured()).put("testMode", BuildConfig.DEBUG);
    }
    void handle(String id, String method, JSONObject payload) {
        try {
            if (method.equals("status")) { activity.reply(id, status()); return; }
            if (method.equals("audience")) {
                String next = payload.optString("audience", "unknown");
                if (!Arrays.asList("adult", "child", "unknown").contains(next)) next = "unknown";
                audience = next;
                prefs.edit().putString("audience", next).apply();
                if (adult()) prepareConsent(id); else {
                    adsReady = false;
                    if (billing != null) { billing.endConnection(); billing = null; }
                    products.clear();
                    activity.reply(id, status());
                }
                return;
            }
            if (!adult()) { activity.error(id, "AUDIENCE_REQUIRED", "Bu özellik yetişkin alanındadır."); return; }
            switch (method) {
                case "catalog": catalog(id); break;
                case "reward": reward(id, payload.optString("placement")); break;
                case "purchase": purchase(id, payload.optString("sku")); break;
                case "restore": restore(id); break;
                case "privacy":
                    if (consent == null || consent.getPrivacyOptionsRequirementStatus() != ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED) activity.reply(id, status());
                    else UserMessagingPlatform.showPrivacyOptionsForm(activity, error -> { try { if (error != null) activity.error(id, "CONSENT", "Gizlilik tercihleri açılamadı."); else activity.reply(id, status()); } catch (Exception ignored) {} });
                    break;
                default: activity.error(id, "UNKNOWN_METHOD", "Bu işlem desteklenmiyor.");
            }
        } catch (Exception e) { activity.error(id, "NATIVE_ERROR", "İşlem tamamlanamadı. Yeniden deneyebilirsin."); }
    }
    private void prepareConsent(String id) {
        if (consent == null) consent = UserMessagingPlatform.getConsentInformation(activity);
        ConsentRequestParameters params = new ConsentRequestParameters.Builder().setTagForUnderAgeOfConsent(false).build();
        consent.requestConsentInfoUpdate(activity, params, () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, error -> {
            if (!adult()) { activity.error(id, "AUDIENCE_CHANGED", "Yaş tercihi değişti."); return; }
            if (error == null && consent.canRequestAds() && !adUnit().isEmpty()) initializeAds(id);
            else { adsReady = false; try { activity.reply(id, status()); } catch (Exception ignored) {} }
        }), error -> { adsReady = false; try { activity.reply(id, status()); } catch (Exception ignored) {} });
    }
    private void initializeAds(String id) {
        if (adsReady || adsStarting) { try { activity.reply(id, status()); } catch (Exception ignored) {} return; }
        adsStarting = true;
        MobileAds.setRequestConfiguration(new RequestConfiguration.Builder().setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_PG).build());
        MobileAds.initialize(activity, result -> activity.runOnUiThread(() -> {
            adsStarting = false; adsReady = adult() && consent.canRequestAds();
            try { activity.reply(id, status()); } catch (Exception ignored) {}
        }));
    }
    private void reward(String id, String placement) {
        if (!Arrays.asList("sanctuary_gold", "result_double").contains(placement)) { activity.error(id, "PLACEMENT", "Ödül alanı bulunamadı."); return; }
        if (!adult() || !adsReady || consent == null || !consent.canRequestAds() || adUnit().isEmpty()) { activity.error(id, "ADS_UNAVAILABLE", "Şu anda reklam yok. Ödül verilmedi."); return; }
        if (rewardBusy) { activity.error(id, "BUSY", "Bir reklam zaten açılıyor."); return; }
        rewardBusy = true;
        RewardedAd.load(activity, adUnit(), new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override public void onAdFailedToLoad(LoadAdError error) { rewardBusy = false; activity.error(id, "NO_FILL", "Şu anda reklam yok. Daha sonra tekrar dene."); }
            @Override public void onAdLoaded(RewardedAd ad) {
                if (!adult()) { rewardBusy = false; activity.error(id, "AUDIENCE_CHANGED", "Yaş tercihi değişti."); return; }
                final boolean[] earned = {false};
                ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override public void onAdFailedToShowFullScreenContent(AdError error) { rewardBusy = false; activity.error(id, "AD_FAILED", "Reklam açılamadı. Ödül verilmedi."); }
                    @Override public void onAdDismissedFullScreenContent() { rewardBusy = false; if (!earned[0]) activity.error(id, "CANCELLED", "Reklam tamamlanmadı. Ödül verilmedi."); }
                });
                ad.show(activity, reward -> {
                    if (earned[0] || !adult()) return;
                    earned[0] = true;
                    try { activity.reply(id, new JSONObject().put("completed", true).put("receipt", "ad-" + UUID.randomUUID()).put("placement", placement).put("testMode", BuildConfig.DEBUG)); } catch (Exception ignored) {}
                });
            }
        });
    }
    private void withBilling(String id, Runnable ready) {
        if (billing != null && billing.isReady()) { ready.run(); return; }
        if (billingConnecting) { activity.error(id, "BUSY", "Google Play bağlantısı hazırlanıyor."); return; }
        billingConnecting = true;
        if (billing == null) billing = BillingClient.newBuilder(activity).setListener(this::purchasesUpdated).enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()).enableAutoServiceReconnection().build();
        billing.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult result) { billingConnecting = false; if (!adult()) activity.error(id, "AUDIENCE_CHANGED", "Yaş tercihi değişti."); else if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) ready.run(); else activity.error(id, "STORE_UNAVAILABLE", "Google Play mağazasına bağlanılamadı."); }
            @Override public void onBillingServiceDisconnected() { billingConnecting = false; }
        });
    }
    private void catalog(String id) {
        if (!verifierConfigured()) { activity.replyArray(id, new JSONArray()); return; }
        withBilling(id, () -> {
            List<QueryProductDetailsParams.Product> query = new ArrayList<>();
            for (String sku : SKUS) query.add(QueryProductDetailsParams.Product.newBuilder().setProductId(sku).setProductType(BillingClient.ProductType.INAPP).build());
            billing.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(query).build(), (result, response) -> {
                if (!adult()) { activity.error(id, "AUDIENCE_CHANGED", "Yaş tercihi değişti."); return; }
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) { activity.error(id, "STORE_UNAVAILABLE", "Ürünler alınamadı."); return; }
                JSONArray list = new JSONArray(); products.clear();
                try {
                    for (ProductDetails p : response.getProductDetailsList()) {
                        List<ProductDetails.OneTimePurchaseOfferDetails> offers = p.getOneTimePurchaseOfferDetailsList();
                        if (!SKUS.contains(p.getProductId()) || offers == null || offers.isEmpty()) continue;
                        products.put(p.getProductId(), p);
                        list.put(new JSONObject().put("sku", p.getProductId()).put("price", offers.get(0).getFormattedPrice()));
                    }
                    activity.replyArray(id, list);
                } catch (Exception e) { activity.error(id, "CATALOG_ERROR", "Ürünler okunamadı."); }
            });
        });
    }
    private void purchase(String id, String sku) {
        // This check precedes launching Play: no charge can happen without a configured verifier.
        if (!verifierConfigured()) { activity.error(id, "BILLING_NOT_CONFIGURED", "Satın alma henüz etkin değil."); return; }
        if (!SKUS.contains(sku) || !products.containsKey(sku)) { activity.error(id, "PRODUCT_UNAVAILABLE", "Bu ürün şu anda satışta değil."); return; }
        if (purchaseRequest != null) { activity.error(id, "BUSY", "Bir satın alma zaten açık."); return; }
        withBilling(id, () -> {
            ProductDetails p = products.get(sku);
            BillingFlowParams.ProductDetailsParams detail = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p).setOfferToken(p.getOneTimePurchaseOfferDetailsList().get(0).getOfferToken()).build();
            purchaseRequest = id;
            BillingResult result = billing.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(detail)).build());
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) { purchaseRequest = null; activity.error(id, "PURCHASE_FAILED", "Satın alma başlatılamadı."); }
        });
    }
    private void purchasesUpdated(BillingResult result, List<Purchase> purchases) {
        String id = purchaseRequest; purchaseRequest = null;
        if (id == null) return; // Incomplete/interrupted transactions are recovered by restore.
        if (result.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) { try { activity.reply(id, new JSONObject().put("state", "cancelled")); } catch (Exception ignored) {} return; }
        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || purchases == null) { activity.error(id, "PURCHASE_FAILED", "Satın alma tamamlanamadı."); return; }
        for (Purchase p : purchases) if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) { try { activity.reply(id, new JSONObject().put("state", "pending")); } catch (Exception ignored) {} return; }
        // Return the full active non-consumable entitlement set, not just the new item.
        billing.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(), (queryResult, allPurchases) -> {
            if (queryResult.getResponseCode() != BillingClient.BillingResponseCode.OK) activity.error(id, "RESTORE_REQUIRED", "Satın alma kaydedildi; hakları Google Play’den yeniden yükle."); else verify(id, allPurchases);
        });
    }
    private void restore(String id) {
        if (!verifierConfigured()) { activity.error(id, "BILLING_NOT_CONFIGURED", "Google Play doğrulaması henüz etkin değil."); return; }
        withBilling(id, () -> billing.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(), (result, list) -> {
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) activity.error(id, "RESTORE_FAILED", "Satın almalar alınamadı."); else verify(id, list);
        }));
    }
    private void verify(String id, List<Purchase> purchases) {
        if (!adult() || !verifierConfigured()) { activity.error(id, "VERIFICATION_REQUIRED", "Doğrulama yapılamadı; ürün açılmadı."); return; }
        // Tokens never cross the Javascript bridge, logs or local storage.
        network.execute(() -> {
            HttpsURLConnection connection = null;
            try {
                JSONArray input = new JSONArray(); Set<String> requested = new HashSet<>(); List<Purchase> completed = new ArrayList<>();
                for (Purchase p : purchases) {
                    if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
                    JSONArray skus = new JSONArray();
                    for (String sku : p.getProducts()) if (SKUS.contains(sku)) { skus.put(sku); requested.add(sku); }
                    if (skus.length() > 0) { input.put(new JSONObject().put("token", p.getPurchaseToken()).put("skus", skus)); completed.add(p); }
                }
                if (completed.isEmpty()) { activity.reply(id, new JSONObject().put("verified", true).put("entitlements", new JSONArray())); return; }
                connection = (HttpsURLConnection) new URL(BuildConfig.PURCHASE_VERIFIER_URL).openConnection();
                connection.setInstanceFollowRedirects(false); connection.setConnectTimeout(15000); connection.setReadTimeout(15000); connection.setRequestMethod("POST"); connection.setDoOutput(true); connection.setRequestProperty("Content-Type", "application/json");
                byte[] body = new JSONObject().put("packageName", activity.getPackageName()).put("purchases", input).toString().getBytes(StandardCharsets.UTF_8);
                try (java.io.OutputStream out = connection.getOutputStream()) { out.write(body); }
                if (connection.getResponseCode() != 200) throw new IllegalStateException();
                String raw;
                try (java.io.InputStream in = connection.getInputStream(); java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream()) { byte[] chunk = new byte[4096]; int count; while ((count = in.read(chunk)) != -1) { bytes.write(chunk, 0, count); if (bytes.size() > 65536) throw new IllegalStateException(); } raw = bytes.toString("UTF-8"); }
                JSONObject result = new JSONObject(raw); JSONArray rights = result.getJSONArray("entitlements");
                if (!result.optBoolean("verified") || !result.optString("packageName").equals(activity.getPackageName())) throw new IllegalStateException();
                for (int i = 0; i < rights.length(); i++) if (!requested.contains(rights.getString(i)) || !SKUS.contains(rights.getString(i))) throw new IllegalStateException();
                activity.runOnUiThread(() -> {
                    if (!adult()) { activity.error(id, "AUDIENCE_CHANGED", "Yaş tercihi değişti."); return; }
                    // The backend must acknowledge verified purchases itself, idempotently.
                    try { activity.reply(id, new JSONObject().put("verified", true).put("entitlements", rights)); } catch (Exception ignored) {}
                });
            } catch (Exception e) { activity.error(id, "VERIFICATION_FAILED", "Ödeme doğrulanamadı. Haklar Google Play’den tekrar yüklenebilir."); }
            finally { if (connection != null) connection.disconnect(); }
        });
    }
    void close() { closed = true; if (billing != null) billing.endConnection(); network.shutdownNow(); }
}
