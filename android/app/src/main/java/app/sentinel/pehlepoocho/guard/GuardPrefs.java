package app.sentinel.pehlepoocho.guard;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Guard settings and the recent-alert list, stored only on this phone. */
public final class GuardPrefs {

  private static final String FILE = "sentinel_guard";
  private static final String SMS_ON = "sms_guard";
  private static final String CALLS_ON = "call_guard";
  private static final String LANGUAGE = "language";
  private static final String ALERTS = "recent_alerts";
  private static final String OPEN_TARGET = "open_target";
  private static final int MAX_ALERTS = 30;

  private GuardPrefs() {}

  private static SharedPreferences prefs(Context c) {
    return c.getApplicationContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
  }

  public static boolean smsGuard(Context c) {
    return prefs(c).getBoolean(SMS_ON, true);
  }

  public static boolean callGuard(Context c) {
    return prefs(c).getBoolean(CALLS_ON, true);
  }

  public static void setSmsGuard(Context c, boolean on) {
    prefs(c).edit().putBoolean(SMS_ON, on).apply();
  }

  public static void setCallGuard(Context c, boolean on) {
    prefs(c).edit().putBoolean(CALLS_ON, on).apply();
  }

  /** App language for notification text: "hi", "hinglish" or "en". */
  public static String language(Context c) {
    return prefs(c).getString(LANGUAGE, "hinglish");
  }

  public static void setLanguage(Context c, String lang) {
    if ("hi".equals(lang) || "hinglish".equals(lang) || "en".equals(lang)) {
      prefs(c).edit().putString(LANGUAGE, lang).apply();
    }
  }

  /** Keep a masked record of an alert (newest first, capped). Never stores full message text. */
  public static synchronized void addAlert(Context c, String type, String from, String level, List<String> reasons, String snippet) {
    try {
      JSONArray old = new JSONArray(prefs(c).getString(ALERTS, "[]"));
      JSONArray next = new JSONArray();
      JSONObject a = new JSONObject();
      a.put("type", type);
      a.put("from", from == null ? "" : from);
      a.put("level", level);
      a.put("reasons", new JSONArray(reasons));
      a.put("snippet", FraudScorer.maskDigits(snippet, 140));
      a.put("time", System.currentTimeMillis());
      next.put(a);
      for (int i = 0; i < old.length() && next.length() < MAX_ALERTS; i++) next.put(old.get(i));
      prefs(c).edit().putString(ALERTS, next.toString()).apply();
    } catch (JSONException ignored) {
      // A broken list is simply replaced next time.
      prefs(c).edit().remove(ALERTS).apply();
    }
  }

  public static JSONArray alerts(Context c) {
    try {
      return new JSONArray(prefs(c).getString(ALERTS, "[]"));
    } catch (JSONException e) {
      return new JSONArray();
    }
  }

  public static void clearAlerts(Context c) {
    prefs(c).edit().remove(ALERTS).apply();
  }

  /** Screen to open after the user taps a Sentinel notification ("guard"), consumed once. */
  public static void setOpenTarget(Context c, String target) {
    prefs(c).edit().putString(OPEN_TARGET, target).apply();
  }

  public static String consumeOpenTarget(Context c) {
    String t = prefs(c).getString(OPEN_TARGET, null);
    if (t != null) prefs(c).edit().remove(OPEN_TARGET).apply();
    return t;
  }
}
