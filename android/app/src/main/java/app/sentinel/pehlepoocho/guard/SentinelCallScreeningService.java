package app.sentinel.pehlepoocho.guard;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.ContactsContract;
import android.telecom.Call;
import android.telecom.CallScreeningService;
import android.telecom.Connection;
import androidx.annotation.NonNull;
import androidx.annotation.RequiresApi;
import androidx.core.content.ContextCompat;
import java.util.List;

/**
 * Android's call-screening hook (Android 10+, granted through the "caller ID & spam app" role).
 * Sentinel never blocks or answers a call and cannot hear it: it only warns, with a card over the
 * call screen and a notification, when the caller is not in the contacts.
 */
@RequiresApi(api = Build.VERSION_CODES.Q)
public class SentinelCallScreeningService extends CallScreeningService {

  @Override
  public void onScreenCall(@NonNull Call.Details details) {
    // Always let the call through unchanged.
    respondToCall(details, new CallResponse.Builder().build());

    if (!GuardPrefs.callGuard(this)) return;
    if (details.getCallDirection() != Call.Details.DIRECTION_INCOMING) return;

    Uri handle = details.getHandle();
    String number = handle == null ? "" : handle.getSchemeSpecificPart();
    if (isKnownContact(this, number)) return;

    List<String> reasons = FraudScorer.callerSignals(number);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
        && details.getCallerNumberVerificationStatus() == Connection.VERIFICATION_STATUS_FAILED) {
      reasons.add("spoofed");
    }

    String lang = GuardPrefs.language(this);
    GuardPrefs.addAlert(this, "call", number, FraudScorer.MEDIUM, reasons, "");
    CallWarningOverlay.show(this, reasons);
    AlertNotifier.notify(this, 9100, GuardText.callTitle(lang), GuardText.callBody(lang, reasons));
  }

  /** True when the number is saved in the contacts (needs the contacts permission). */
  static boolean isKnownContact(Context c, String number) {
    if (number == null || number.isEmpty()) return false;
    if (ContextCompat.checkSelfPermission(c, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
      return false;
    }
    Uri uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number));
    try (Cursor cur = c.getContentResolver().query(uri, new String[] {ContactsContract.PhoneLookup._ID}, null, null, null)) {
      return cur != null && cur.moveToFirst();
    } catch (RuntimeException e) {
      return false;
    }
  }
}
