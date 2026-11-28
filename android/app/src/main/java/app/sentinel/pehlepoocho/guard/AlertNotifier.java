package app.sentinel.pehlepoocho.guard;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import app.sentinel.pehlepoocho.MainActivity;
import app.sentinel.pehlepoocho.R;

/** Posts Sentinel fraud alerts as high-priority notifications that open the Protection screen. */
public final class AlertNotifier {

  public static final String CHANNEL_ID = "sentinel_alerts";
  public static final String EXTRA_OPEN = "sentinel_open";

  private AlertNotifier() {}

  public static void ensureChannel(Context c) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
    NotificationManager nm = c.getSystemService(NotificationManager.class);
    if (nm == null) return;
    NotificationChannel ch = new NotificationChannel(
        CHANNEL_ID, GuardText.channelName(GuardPrefs.language(c)), NotificationManager.IMPORTANCE_HIGH);
    ch.enableVibration(true);
    ch.setShowBadge(true);
    nm.createNotificationChannel(ch);
  }

  public static boolean canNotify(Context c) {
    if (Build.VERSION.SDK_INT >= 33
        && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
      return false;
    }
    return NotificationManagerCompat.from(c).areNotificationsEnabled();
  }

  static PendingIntent openAppIntent(Context c, int requestCode) {
    Intent open = new Intent(c, MainActivity.class);
    open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    open.putExtra(EXTRA_OPEN, "guard");
    return PendingIntent.getActivity(c, requestCode, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  public static void notify(Context c, int id, String title, String body) {
    if (!canNotify(c)) return;
    ensureChannel(c);
    NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL_ID)
        .setSmallIcon(R.drawable.ic_stat_sentinel)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setCategory(NotificationCompat.CATEGORY_MESSAGE)
        .setColor(0xFF6D001A)
        .setAutoCancel(true)
        .setContentIntent(openAppIntent(c, id));
    try {
      NotificationManagerCompat.from(c).notify(id, b.build());
    } catch (SecurityException ignored) {
      // Notification permission revoked between the check and the post.
    }
  }
}
