package pt.ciphervault.auroravault;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.security.Key;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Selar dados com uma chave AES que só existe no chip deste telemóvel (sem impressão digital): o PIN, os avisos de
 * validades e as associações app→conta. Fora deste telemóvel, os ficheiros não se conseguem abrir.
 */
final class Seal {

    private static final String KS = "AndroidKeyStore";
    private static final String ALIAS = "av_seal_v1";

    private Seal() {}

    static byte[] seal(byte[] plain) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key(true));
        byte[] ct = c.doFinal(plain);
        byte[] iv = c.getIV();
        byte[] out = new byte[iv.length + ct.length];
        System.arraycopy(iv, 0, out, 0, iv.length);
        System.arraycopy(ct, 0, out, iv.length, ct.length);
        return out;
    }

    /** Lança exceção se a chave já não existir ou os dados tiverem sido alterados. */
    static byte[] open(byte[] sealed) throws Exception {
        SecretKey k = key(false);
        if (k == null || sealed == null || sealed.length < 13) throw new IllegalStateException("selado indisponível");
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, k, new GCMParameterSpec(128, sealed, 0, 12));
        return c.doFinal(sealed, 12, sealed.length - 12);
    }

    private static synchronized SecretKey key(boolean create) throws Exception {
        KeyStore ks = KeyStore.getInstance(KS);
        ks.load(null);
        Key k = ks.getKey(ALIAS, null);
        if (k != null || !create) return (SecretKey) k;
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KS);
        kg.init(
            new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        );
        return kg.generateKey();
    }
}
