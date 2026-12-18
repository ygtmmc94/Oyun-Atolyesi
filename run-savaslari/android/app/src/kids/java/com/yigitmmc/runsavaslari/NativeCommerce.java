package com.yigitmmc.runsavaslari;
import org.json.JSONObject;
import org.json.JSONArray;
/** Children's build has no ad SDK, billing SDK, Internet permission or commercial flow. */
final class NativeCommerce {
    private final MainActivity activity;
    NativeCommerce(MainActivity activity) { this.activity = activity; }
    void handle(String id, String method, JSONObject payload) {
        try {
            if (method.equals("status") || method.equals("audience")) activity.reply(id, new JSONObject().put("platform", "android").put("adsAvailable", false).put("billingAvailable", false).put("testMode", false).put("audience", "child").put("kids", true));
            else if (method.equals("catalog")) activity.replyArray(id, new JSONArray());
            else activity.error(id, "KIDS_MODE", "Matematik Koşusu reklam ve satın alma içermez.");
        } catch (Exception ignored) {}
    }
    void close() {}
}
