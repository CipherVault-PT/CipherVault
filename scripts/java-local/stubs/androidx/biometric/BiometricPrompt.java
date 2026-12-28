package androidx.biometric;
public class BiometricPrompt { public static final int ERROR_LOCKOUT=7,ERROR_LOCKOUT_PERMANENT=9,ERROR_NO_BIOMETRICS=11,ERROR_HW_NOT_PRESENT=12,ERROR_HW_UNAVAILABLE=1;
 public BiometricPrompt(androidx.fragment.app.FragmentActivity a, java.util.concurrent.Executor e, AuthenticationCallback c){}
 public void authenticate(PromptInfo i, CryptoObject c){}
 public static class CryptoObject { public CryptoObject(javax.crypto.Cipher c){} public javax.crypto.Cipher getCipher(){return null;} }
 public static class AuthenticationResult { public CryptoObject getCryptoObject(){return null;} }
 public static abstract class AuthenticationCallback { public void onAuthenticationSucceeded(AuthenticationResult r){} public void onAuthenticationError(int c, CharSequence s){} }
 public static class PromptInfo { public static class Builder { public Builder setTitle(CharSequence s){return this;} public Builder setSubtitle(CharSequence s){return this;} public Builder setNegativeButtonText(CharSequence s){return this;} public Builder setAllowedAuthenticators(int i){return this;} public Builder setConfirmationRequired(boolean b){return this;} public PromptInfo build(){return null;} } } }
