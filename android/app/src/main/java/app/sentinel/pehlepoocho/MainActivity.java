package app.sentinel.pehlepoocho;

import android.content.Intent;
import android.os.Bundle;
import app.sentinel.pehlepoocho.guard.AlertNotifier;
import app.sentinel.pehlepoocho.guard.GuardPrefs;
import app.sentinel.pehlepoocho.guard.SentinelGuardPlugin;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(SentinelGuardPlugin.class);
    rememberOpenTarget(getIntent());
    super.onCreate(savedInstanceState);
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    rememberOpenTarget(intent);
  }

  /** A tapped Sentinel notification asks the app to show the Protection screen. */
  private void rememberOpenTarget(Intent intent) {
    if (intent == null) return;
    String target = intent.getStringExtra(AlertNotifier.EXTRA_OPEN);
    if (target != null) GuardPrefs.setOpenTarget(this, target);
  }
}
