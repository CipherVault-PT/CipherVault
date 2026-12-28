package pt.ciphervault.auroravault;

import java.util.function.Supplier;

/**
 * A palavra-passe forte sugerida num site ou app, só em memória e durante 10 minutos:
 * · a sugestão é sempre a mesma enquanto preenches o registo (o Android pode voltar a perguntar a meio, e «confirmar»
 *   tem de levar exatamente a mesma);
 * · se a usaste, aparece pronta no ecrã de entrada a seguir (depois de redefinires a palavra-passe, por exemplo).
 * Quem a guarda para sempre é a caixa de entrada, no momento em que a escolhes (AutofillGenActivity).
 * Sem Android: testado na JVM.
 */
final class AutofillGen {

    static final long TTL = 600_000L;

    private static String key, pw;
    private static long at;
    private static boolean used;

    private AutofillGen() {}

    static synchronized String suggest(String k, long now, Supplier<String> make) {
        if (!known(k)) return make.get();
        if (pw == null || !k.equals(key) || expired(now)) {
            key = k;
            pw = make.get();
            used = false;
        }
        at = now;
        return pw;
    }

    /** Escolhida agora: a mesma que foi sugerida (ou uma nova, se entretanto passou o prazo). */
    static synchronized String use(String k, long now, Supplier<String> make) {
        String p = suggest(k, now, make);
        if (known(k)) used = true;
        return p;
    }

    /** O Android disse que a última sugestão foi escolhida. */
    static synchronized void chosen() {
        if (pw != null) used = true;
    }

    /** Para o ecrã de entrada do mesmo sítio: só se foi mesmo usada. */
    static synchronized String recent(String k, long now) {
        if (expired(now)) clear();
        return used && k != null && k.equals(key) ? pw : null;
    }

    static synchronized void clear() {
        key = null;
        pw = null;
        used = false;
        at = 0;
    }

    /** «browser|» sem site: não se sabe onde se está, não há sítio a que juntar a palavra-passe. */
    private static boolean known(String k) {
        return k != null && !k.isEmpty() && !k.endsWith("|");
    }

    private static boolean expired(long now) {
        return now - at > TTL || now < at;
    }
}
