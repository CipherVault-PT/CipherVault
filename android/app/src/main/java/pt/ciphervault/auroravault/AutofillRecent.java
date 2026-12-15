package pt.ciphervault.auroravault;

/**
 * A conta escolhida há instantes, depois da impressão digital. Se o browser deixar cair o preenchimento (o Chrome às
 * vezes perde-o enquanto o ecrã de escolha está aberto), ao tocar outra vez no campo ela já aparece pronta, sem pedir
 * a impressão digital de novo. Só em memória, só para o mesmo site/app e só por 2 minutos; bloquear o cofre apaga-a.
 * Sem Android: testado na JVM.
 */
final class AutofillRecent {

    static final long TTL = 120_000L;

    private static String key;
    private static Accounts.Account account;
    private static long at;

    private AutofillRecent() {}

    /** Mesmo site (domínio registável) no mesmo browser, ou a mesma app. */
    static String key(String pkg, String domain) {
        if (pkg == null || pkg.isEmpty()) return "";
        return Domains.isBrowser(pkg) ? pkg + "|" + Domains.registrable(domain == null ? "" : domain) : pkg;
    }

    static synchronized void put(String k, Accounts.Account a, long now) {
        if (k == null || k.isEmpty() || a == null || (Domains.isBrowser(k.split("\\|")[0]) && k.endsWith("|"))) return;
        key = k;
        account = a;
        at = now;
    }

    static synchronized Accounts.Account get(String k, long now) {
        if (account == null || now - at > TTL || now < at) {
            clear();
            return null;
        }
        return k != null && k.equals(key) ? account : null;
    }

    static synchronized void clear() {
        key = null;
        account = null;
        at = 0;
    }
}
