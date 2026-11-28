package app.sentinel.pehlepoocho.guard;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Checks every incoming SMS on the phone itself and raises a notification when it looks like a
 * fraud. The message text is never uploaded; only a masked snippet is kept in the alert list.
 */
public class SmsReceiver extends BroadcastReceiver {

  @Override
  public void onReceive(Context context, Intent intent) {
    if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
    if (!GuardPrefs.smsGuard(context)) return;

    SmsMessage[] parts = Telephony.Sms.Intents.getMessagesFromIntent(intent);
    if (parts == null || parts.length == 0) return;

    // Multi-part messages arrive as several PDUs: join them per sender.
    Map<String, StringBuilder> bySender = new LinkedHashMap<>();
    for (SmsMessage m : parts) {
      if (m == null) continue;
      String from = m.getDisplayOriginatingAddress();
      if (from == null) from = "";
      StringBuilder sb = bySender.get(from);
      if (sb == null) {
        sb = new StringBuilder();
        bySender.put(from, sb);
      }
      String body = m.getDisplayMessageBody();
      if (body != null) sb.append(body);
    }

    String lang = GuardPrefs.language(context);
    for (Map.Entry<String, StringBuilder> e : bySender.entrySet()) {
      String from = e.getKey();
      String text = e.getValue().toString();
      FraudScorer.Result r = FraudScorer.scoreMessage(text, from);
      if (!r.isFlagged()) continue;
      GuardPrefs.addAlert(context, "sms", from, r.level, r.reasons, text);
      if (FraudScorer.shouldNotify(r, from)) {
        boolean high = FraudScorer.HIGH.equals(r.level);
        AlertNotifier.notify(
            context,
            (int) (System.currentTimeMillis() & 0x0FFFFFFF),
            GuardText.smsTitle(lang, high),
            GuardText.smsBody(lang, from, r.reasons));
      }
    }
  }
}
