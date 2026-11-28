package app.sentinel.pehlepoocho.guard;

import android.Manifest;
import android.app.role.RoleManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.provider.Telephony;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;

/**
 * Bridge between the Sentinel app screen and Android's protection features: SMS checks, call
 * warnings (call-screening role), the over-other-apps warning card and notifications.
 */
@CapacitorPlugin(
    name = "SentinelGuard",
    permissions = {
      @Permission(alias = "sms", strings = {Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS}),
      @Permission(alias = "contacts", strings = {Manifest.permission.READ_CONTACTS}),
      @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS}),
    })
public class SentinelGuardPlugin extends Plugin {

  private static final long DAY_MS = 24L * 60 * 60 * 1000;

  @Override
  public void load() {
    AlertNotifier.ensureChannel(getContext());
  }

  private boolean notificationsGranted() {
    if (Build.VERSION.SDK_INT < 33) return AlertNotifier.canNotify(getContext());
    return getPermissionState("notifications") == PermissionState.GRANTED && AlertNotifier.canNotify(getContext());
  }

  private boolean holdsScreeningRole() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false;
    RoleManager rm = getContext().getSystemService(RoleManager.class);
    return rm != null && rm.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING) && rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING);
  }

  private JSObject status() {
    Context c = getContext();
    JSObject s = new JSObject();
    s.put("sms", getPermissionState("sms") == PermissionState.GRANTED);
    s.put("contacts", getPermissionState("contacts") == PermissionState.GRANTED);
    s.put("notifications", notificationsGranted());
    s.put("overlay", CallWarningOverlay.canShow(c));
    s.put("callScreeningSupported", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q);
    s.put("callScreening", holdsScreeningRole());
    s.put("smsGuard", GuardPrefs.smsGuard(c));
    s.put("callGuard", GuardPrefs.callGuard(c));
    return s;
  }

  @PluginMethod
  public void getStatus(PluginCall call) {
    call.resolve(status());
  }

  @PluginMethod
  public void setOptions(PluginCall call) {
    Context c = getContext();
    Boolean sms = call.getBoolean("smsGuard");
    Boolean calls = call.getBoolean("callGuard");
    String lang = call.getString("language");
    if (sms != null) GuardPrefs.setSmsGuard(c, sms);
    if (calls != null) GuardPrefs.setCallGuard(c, calls);
    if (lang != null) {
      GuardPrefs.setLanguage(c, lang);
      AlertNotifier.ensureChannel(c);
    }
    call.resolve(status());
  }

  @PluginMethod
  public void requestSms(PluginCall call) {
    if (getPermissionState("sms") == PermissionState.GRANTED) call.resolve(status());
    else requestPermissionForAlias("sms", call, "afterPermission");
  }

  @PluginMethod
  public void requestContacts(PluginCall call) {
    if (getPermissionState("contacts") == PermissionState.GRANTED) call.resolve(status());
    else requestPermissionForAlias("contacts", call, "afterPermission");
  }

  @PluginMethod
  public void requestNotifications(PluginCall call) {
    if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
      call.resolve(status());
    } else {
      requestPermissionForAlias("notifications", call, "afterPermission");
    }
  }

  @PermissionCallback
  private void afterPermission(PluginCall call) {
    call.resolve(status());
  }

  @PluginMethod
  public void openOverlaySettings(PluginCall call) {
    Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
    startActivityForResult(call, i, "afterSettings");
  }

  @PluginMethod
  public void requestCallScreening(PluginCall call) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      call.resolve(status());
      return;
    }
    RoleManager rm = getContext().getSystemService(RoleManager.class);
    if (rm == null || !rm.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING) || rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) {
      call.resolve(status());
      return;
    }
    startActivityForResult(call, rm.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING), "afterSettings");
  }

  @ActivityCallback
  private void afterSettings(PluginCall call, ActivityResult result) {
    if (call != null) call.resolve(status());
  }

  /**
   * Check recent inbox messages on the phone. Returns only the flagged ones, with masked
   * snippets; message text is never sent anywhere.
   */
  @PluginMethod
  public void scanInbox(PluginCall call) {
    if (getPermissionState("sms") != PermissionState.GRANTED) {
      call.reject("SMS permission not granted", "PERMISSION_DENIED");
      return;
    }
    int days = Math.max(1, Math.min(90, call.getInt("days", 30)));
    int limit = Math.max(1, Math.min(1000, call.getInt("limit", 300)));
    long since = System.currentTimeMillis() - days * DAY_MS;
    JSArray flagged = new JSArray();
    int scanned = 0;
    String[] cols = {Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE};
    try (Cursor cur = getContext().getContentResolver().query(
        Telephony.Sms.Inbox.CONTENT_URI, cols, Telephony.Sms.DATE + " >= ?", new String[] {String.valueOf(since)},
        Telephony.Sms.DEFAULT_SORT_ORDER)) {
      while (cur != null && cur.moveToNext() && scanned < limit) {
        scanned++;
        String from = cur.getString(0);
        String body = cur.getString(1);
        long date = cur.getLong(2);
        FraudScorer.Result r = FraudScorer.scoreMessage(body, from);
        if (!r.isFlagged()) continue;
        JSObject item = new JSObject();
        item.put("from", from == null ? "" : from);
        item.put("level", r.level);
        item.put("reasons", new JSArray(r.reasons));
        item.put("snippet", FraudScorer.maskDigits(body, 160));
        item.put("time", date);
        flagged.put(item);
      }
    } catch (RuntimeException e) {
      call.reject("Could not read messages", "READ_FAILED");
      return;
    }
    JSObject out = new JSObject();
    out.put("scanned", scanned);
    out.put("flagged", flagged);
    call.resolve(out);
  }

  @PluginMethod
  public void getAlerts(PluginCall call) {
    JSONArray list = GuardPrefs.alerts(getContext());
    JSObject out = new JSObject();
    out.put("alerts", list);
    call.resolve(out);
  }

  @PluginMethod
  public void clearAlerts(PluginCall call) {
    GuardPrefs.clearAlerts(getContext());
    call.resolve();
  }

  /** "guard" when the app was opened from a Sentinel notification (consumed once). */
  @PluginMethod
  public void consumeOpenTarget(PluginCall call) {
    JSObject out = new JSObject();
    String t = GuardPrefs.consumeOpenTarget(getContext());
    out.put("target", t == null ? "" : t);
    call.resolve(out);
  }
}
