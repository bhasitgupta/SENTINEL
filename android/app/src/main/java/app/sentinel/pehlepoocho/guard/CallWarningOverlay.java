package app.sentinel.pehlepoocho.guard;

import android.app.PendingIntent;
import android.content.Context;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.List;

/**
 * A warning card drawn over the incoming-call screen ("display over other apps" permission).
 * Built in code so it needs no layout resources; removes itself after a minute or on tap.
 */
public final class CallWarningOverlay {

  private static final long AUTO_HIDE_MS = 60_000;
  private static View current;

  private CallWarningOverlay() {}

  public static boolean canShow(Context c) {
    return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && Settings.canDrawOverlays(c);
  }

  private static int dp(Context c, int v) {
    return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics());
  }

  public static void show(Context context, List<String> reasons) {
    if (!canShow(context)) return;
    final Context c = context.getApplicationContext();
    new Handler(Looper.getMainLooper()).post(() -> {
      hide(c);
      String lang = GuardPrefs.language(c);
      WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
      if (wm == null) return;

      LinearLayout card = new LinearLayout(c);
      card.setOrientation(LinearLayout.VERTICAL);
      int pad = dp(c, 18);
      card.setPadding(pad, pad, pad, pad);
      GradientDrawable bg = new GradientDrawable();
      bg.setColor(0xF2_6D_00_1A);
      bg.setCornerRadius(dp(c, 22));
      bg.setStroke(dp(c, 2), 0xFF_E4_56_6F);
      card.setBackground(bg);

      TextView title = new TextView(c);
      title.setText("Sentinel · " + GuardText.callTitle(lang));
      title.setTextColor(0xFFFFFFFF);
      title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 19);
      title.setTypeface(Typeface.DEFAULT_BOLD);
      card.addView(title);

      TextView body = new TextView(c);
      body.setText(GuardText.callBody(lang, reasons));
      body.setTextColor(0xFFFFE6EA);
      body.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
      body.setPadding(0, dp(c, 8), 0, dp(c, 12));
      card.addView(body);

      LinearLayout row = new LinearLayout(c);
      row.setOrientation(LinearLayout.HORIZONTAL);
      Button ask = new Button(c);
      ask.setText(GuardText.openApp(lang));
      ask.setAllCaps(false);
      ask.setMinHeight(dp(c, 56));
      ask.setOnClickListener(v -> {
        hide(c);
        try {
          AlertNotifier.openAppIntent(c, 7001).send();
        } catch (PendingIntent.CanceledException ignored) {
          // App could not be opened; the notification is still there.
        }
      });
      Button ok = new Button(c);
      ok.setText(GuardText.dismiss(lang));
      ok.setAllCaps(false);
      ok.setMinHeight(dp(c, 56));
      ok.setOnClickListener(v -> hide(c));
      LinearLayout.LayoutParams half = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
      row.addView(ask, half);
      row.addView(ok, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
      card.addView(row);

      WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
          WindowManager.LayoutParams.MATCH_PARENT,
          WindowManager.LayoutParams.WRAP_CONTENT,
          WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
          WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
          PixelFormat.TRANSLUCENT);
      lp.gravity = Gravity.TOP;
      lp.x = 0;
      lp.y = dp(c, 48);
      lp.horizontalMargin = 0.03f;

      try {
        wm.addView(card, lp);
        current = card;
        new Handler(Looper.getMainLooper()).postDelayed(() -> hide(c), AUTO_HIDE_MS);
      } catch (RuntimeException ignored) {
        // Permission revoked or window rejected: the notification still warns.
        current = null;
      }
    });
  }

  public static void hide(Context c) {
    View v = current;
    if (v == null) return;
    current = null;
    WindowManager wm = (WindowManager) c.getApplicationContext().getSystemService(Context.WINDOW_SERVICE);
    try {
      if (wm != null) wm.removeView(v);
    } catch (RuntimeException ignored) {
      // Already gone.
    }
  }
}
