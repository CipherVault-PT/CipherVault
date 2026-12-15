package pt.ciphervault.auroravault;

import android.app.PendingIntent;
import android.app.slice.Slice;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;
import android.service.autofill.FillRequest;
import android.service.autofill.InlinePresentation;
import android.view.inputmethod.InlineSuggestionsRequest;
import android.widget.RemoteViews;
import android.widget.inline.InlinePresentationSpec;
import androidx.annotation.RequiresApi;
import androidx.autofill.inline.UiVersions;
import androidx.autofill.inline.v1.InlineSuggestionUi;
import java.util.List;

/** Como o Aurora Vault aparece por baixo dos campos (lista do Android) e na barra do teclado (Gboard, Samsung…). */
final class AutofillUi {

    private AutofillUi() {}

    static RemoteViews chip(Context c, String title, String sub) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.af_chip);
        v.setTextViewText(R.id.af_chip_title, title);
        v.setTextViewText(R.id.af_chip_sub, sub);
        return v;
    }

    /** Sugestão na barra do teclado (Android 11+), quando o teclado as aceita. */
    @RequiresApi(30)
    static InlinePresentation inline(Context c, FillRequest req, int index, String title, String sub, int icon) {
        InlineSuggestionsRequest ir = req.getInlineSuggestionsRequest();
        if (ir == null || index >= ir.getMaxSuggestionCount()) return null;
        List<InlinePresentationSpec> specs = ir.getInlinePresentationSpecs();
        if (specs == null || specs.isEmpty()) return null;
        InlinePresentationSpec spec = specs.get(Math.min(index, specs.size() - 1));
        if (!UiVersions.getVersions(spec.getStyle()).contains(UiVersions.INLINE_UI_VERSION_1)) return null;
        // tocar e manter a sugestão abre o Aurora Vault
        PendingIntent attribution = PendingIntent.getActivity(c, 7, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Slice slice = InlineSuggestionUi.newContentBuilder(attribution)
            .setTitle(title)
            .setSubtitle(sub)
            .setStartIcon(Icon.createWithResource(c, icon))
            .setContentDescription(title + " — " + sub)
            .build()
            .getSlice();
        return new InlinePresentation(slice, spec, false);
    }

    /** Nome da app onde se está a preencher (ex.: «Caixadirecta»); se o Android não deixar ver, o nome do pacote. */
    static String appLabel(Context c, String pkg) {
        if (pkg == null || pkg.isEmpty()) return "";
        try {
            PackageManager pm = c.getPackageManager();
            CharSequence l = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0));
            return l == null || l.length() == 0 ? pkg : l.toString();
        } catch (Exception e) {
            return pkg;
        }
    }
}
