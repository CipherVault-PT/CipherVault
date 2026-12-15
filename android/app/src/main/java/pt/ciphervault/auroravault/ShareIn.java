package pt.ciphervault.auroravault;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/** «Partilhar → Aurora Vault» noutra app: texto e ficheiros (fotos, PDF) lidos logo para a memória. */
final class ShareIn {

    static final int MAX_FILES = 10;
    static final long MAX_FILE = 20L << 20, MAX_TOTAL = 30L << 20;

    static final class Payload {
        String title = "", text = "";
        final List<String> names = new ArrayList<>(), types = new ArrayList<>();
        final List<byte[]> data = new ArrayList<>();
        int skipped;
    }

    private ShareIn() {}

    static boolean isShare(Intent i) {
        String a = i == null ? null : i.getAction();
        return Intent.ACTION_SEND.equals(a) || Intent.ACTION_SEND_MULTIPLE.equals(a);
    }

    @SuppressWarnings("deprecation")
    static Payload read(Context c, Intent i) {
        Payload p = new Payload();
        String subject = i.getStringExtra(Intent.EXTRA_SUBJECT), title = i.getStringExtra(Intent.EXTRA_TITLE);
        p.title = clip(subject != null && !subject.isEmpty() ? subject : title, 200);
        CharSequence text = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
        p.text = clip(text == null ? null : text.toString(), 100_000);
        List<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) {
            ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (l != null) uris.addAll(l);
        } else {
            Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) uris.add(u);
        }
        ContentResolver cr = c.getContentResolver();
        String own = c.getPackageName() + ".fileprovider";
        long total = 0;
        for (Uri u : uris) {
            // só conteúdo de outras apps (nada de file:// nem dos ficheiros privados do próprio Aurora Vault)
            if (u == null || !ContentResolver.SCHEME_CONTENT.equals(u.getScheme()) || own.equals(u.getAuthority()) || p.data.size() >= MAX_FILES) {
                p.skipped++;
                continue;
            }
            String name = "ficheiro";
            long size = -1;
            try (Cursor cur = cr.query(u, new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }, null, null, null)) {
                if (cur != null && cur.moveToFirst()) {
                    int ni = cur.getColumnIndex(OpenableColumns.DISPLAY_NAME), si = cur.getColumnIndex(OpenableColumns.SIZE);
                    if (ni >= 0 && !cur.isNull(ni)) name = cur.getString(ni);
                    if (si >= 0 && !cur.isNull(si)) size = cur.getLong(si);
                }
            } catch (Exception ignored) {}
            if (size > MAX_FILE || (size > 0 && total + size > MAX_TOTAL)) {
                p.skipped++;
                continue;
            }
            byte[] b;
            try (InputStream in = cr.openInputStream(u)) {
                b = in == null ? null : readMax(in, Math.min(MAX_FILE, MAX_TOTAL - total));
            } catch (Exception e) {
                b = null;
            }
            if (b == null) {
                p.skipped++;
                continue;
            }
            total += b.length;
            String type = cr.getType(u);
            p.names.add(name);
            p.types.add(type != null ? type : (i.getType() != null && !i.getType().contains("*") ? i.getType() : "application/octet-stream"));
            p.data.add(b);
        }
        return p;
    }

    private static byte[] readMax(InputStream in, long max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[64 * 1024];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
            if (out.size() > max) return null;
        }
        return out.toByteArray();
    }

    private static String clip(String s, int max) {
        if (s == null) return "";
        s = s.trim();
        return s.length() > max ? s.substring(0, max) : s;
    }
}
