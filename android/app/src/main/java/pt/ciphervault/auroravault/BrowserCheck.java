package pt.ciphervault.auroravault;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import java.io.InputStream;

/**
 * O browser é mesmo o browser? Uma app instalada de outro sítio podia chamar-se «com.android.chrome» (num telemóvel
 * sem o Chrome) e dizer que está em paypal.com. Só conta como browser se veio com o telemóvel ou de uma loja oficial;
 * senão é tratada como uma app qualquer (com confirmação antes de preencher).
 */
final class BrowserCheck {

    private BrowserCheck() {}

    /** Carrega a lista pública de sufixos (uma vez por processo). */
    static void init(Context c) {
        if (Domains.suffixesLoaded()) return;
        try (InputStream in = c.getAssets().open("public_suffix_list.dat")) {
            Domains.loadSuffixes(in);
        } catch (Exception ignored) {
            // sem lista: cada endereço só corresponde a si próprio (mais avisos, nunca menos)
        }
    }

    @SuppressWarnings("deprecation")
    static boolean trusted(Context c, String pkg) {
        if (!Domains.isBrowser(pkg)) return false;
        try {
            PackageManager pm = c.getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            boolean system = (ai.flags & (ApplicationInfo.FLAG_SYSTEM | ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) != 0;
            String installer = Build.VERSION.SDK_INT >= 30
                ? pm.getInstallSourceInfo(pkg).getInstallingPackageName()
                : pm.getInstallerPackageName(pkg);
            return Domains.trustedSource(system, installer);
        } catch (Exception e) {
            return false;
        }
    }
}
