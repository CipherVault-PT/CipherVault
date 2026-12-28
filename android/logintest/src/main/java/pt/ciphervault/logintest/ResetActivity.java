package pt.ciphervault.logintest;

import android.app.Activity;
import android.os.Bundle;

public class ResetActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.reset);
        Echo.on(this, R.id.password, R.id.password_confirmation);
        // sair do ecrã é o que faz o Android perguntar se se guarda a palavra-passe
        findViewById(R.id.send).setOnClickListener(v -> finish());
    }
}
