package pt.ciphervault.auroravault;

import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Avisos de validades e renovações com a app fechada. Quando o cofre abre (ou muda), a app calcula os avisos dos
 * próximos meses (30, 7, 2 e 0 dias antes, às 9h) e entrega-os aqui; ficam selados com a chave do chip e o Android
 * acorda a app à hora de cada um (também depois de reiniciar o telemóvel). Nada sai do telemóvel.
 */
final class Reminders {

    static final String CHANNEL = "avisos";
    static final String ACTION_ALARM = "pt.ciphervault.auroravault.REMIND";
    private static final String FILE = "reminders.bin", SHOWN = "rem_shown";
    /** Um aviso atrasado mais do que isto (telemóvel desligado) já não aparece — vem o seguinte. */
    private static final long LATE = 36 * 3600_000L;

    private Reminders() {}

    static void channel(Context c) {
        NotificationChannel ch = new NotificationChannel(CHANNEL, c.getString(R.string.notif_channel), NotificationManager.IMPORTANCE_DEFAULT);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.createNotificationChannel(ch);
    }

    /** Notificação com o texto escondido no ecrã bloqueado («Tens um aviso novo»). */
    static Notification build(Context c, String title, String body, PendingIntent open) {
        Notification pub = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_aurora)
            .setContentTitle(c.getString(R.string.notif_public_title))
            .setContentText(c.getString(R.string.notif_public_text))
            .build();
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_aurora)
            .setColor(0xFFC9A84C)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(pub)
            .setAutoCancel(true);
        if (open != null) b.setContentIntent(open);
        return b.build();
    }

    /** items: [{k: chave, at: quando (ms), t: título, b: texto}] — substitui a lista anterior. */
    static synchronized void set(Context c, JSONArray items) throws Exception {
        File f = file(c);
        if (items == null || items.length() == 0) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
            schedule(c, Long.MAX_VALUE);
            return;
        }
        AutofillVault.atomicWrite(f, Seal.seal(items.toString().getBytes(StandardCharsets.UTF_8)));
        run(c);
    }

    /** Mostra os avisos que chegaram à hora e marca o alarme para o próximo. */
    static synchronized void run(Context c) {
        JSONArray items = load(c);
        if (items == null) {
            schedule(c, Long.MAX_VALUE);
            return;
        }
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        SharedPreferences p = c.getSharedPreferences(AuroraNativePlugin.PREFS, Context.MODE_PRIVATE);
        Set<String> shown = new HashSet<>(p.getStringSet(SHOWN, Collections.emptySet()));
        Set<String> keys = new HashSet<>();
        List<JSONObject> due = new ArrayList<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject o = items.optJSONObject(i);
            if (o == null) continue;
            String k = o.optString("k", "");
            long at = o.optLong("at", 0);
            if (k.isEmpty() || at <= 0) continue;
            keys.add(k);
            if (shown.contains(k)) continue;
            if (at > now) next = Math.min(next, at);
            else if (now - at < LATE) due.add(o);
            else shown.add(k);
        }
        shown.retainAll(keys);
        if (!due.isEmpty() && NotificationManagerCompat.from(c).areNotificationsEnabled()) {
            post(c, due);
            for (JSONObject o : due) shown.add(o.optString("k", ""));
        }
        p.edit().putStringSet(SHOWN, shown).apply();
        schedule(c, next);
    }

    @SuppressLint("MissingPermission")
    private static void post(Context c, List<JSONObject> due) {
        channel(c);
        NotificationManagerCompat nm = NotificationManagerCompat.from(c);
        PendingIntent open = PendingIntent.getActivity(c, 4, MainActivity.goIntent(c, "cal"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        try {
            if (due.size() <= 3) {
                for (JSONObject o : due) nm.notify(o.optString("k", "aviso"), 2, build(c, o.optString("t", "Aurora Vault"), o.optString("b", ""), open));
                return;
            }
            // muitos no mesmo dia: um só, com a lista
            StringBuilder body = new StringBuilder();
            NotificationCompat.InboxStyle inbox = new NotificationCompat.InboxStyle();
            for (JSONObject o : due) {
                String line = o.optString("b", "");
                inbox.addLine(line);
                if (body.length() > 0) body.append(" · ");
                body.append(line);
            }
            String title = c.getString(R.string.notif_many, due.size());
            Notification n = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_aurora)
                .setColor(0xFFC9A84C)
                .setContentTitle(title)
                .setContentText(body.toString())
                .setStyle(inbox.setBigContentTitle(title))
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setPublicVersion(build(c, c.getString(R.string.notif_public_title), c.getString(R.string.notif_public_text), null))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build();
            nm.notify("avisos", 3, n);
        } catch (SecurityException ignored) {
            // notificações desligadas entretanto
        }
    }

    private static void schedule(Context c, long at) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(
            c, 0, new Intent(c, ReminderReceiver.class).setAction(ACTION_ALARM), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (at == Long.MAX_VALUE) {
            am.cancel(pi);
            pi.cancel();
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); // sem hora exata: o Android junta com outros alarmes (poupa bateria)
        }
    }

    private static JSONArray load(Context c) {
        File f = file(c);
        if (!f.isFile()) return null;
        try {
            return new JSONArray(new String(Seal.open(Files.readAllBytes(f.toPath())), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return null;
        }
    }

    static int count(Context c) {
        JSONArray a = load(c);
        return a == null ? 0 : a.length();
    }

    private static File file(Context c) {
        return new File(c.getNoBackupFilesDir(), FILE);
    }
}
