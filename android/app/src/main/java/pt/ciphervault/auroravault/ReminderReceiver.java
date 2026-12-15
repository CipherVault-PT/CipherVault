package pt.ciphervault.auroravault;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Acorda à hora de um aviso, depois de reiniciar o telemóvel e depois de atualizar a app. */
public class ReminderReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if (!Reminders.ACTION_ALARM.equals(a) && !Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        final Context app = context.getApplicationContext();
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try {
                Reminders.run(app);
            } catch (Exception ignored) {
                // sem avisos desta vez; o próximo abrir da app volta a marcá-los
            } finally {
                pr.finish();
            }
        }, "aurora-avisos").start();
    }
}
