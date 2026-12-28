package pt.ciphervault.logintest;

import android.app.Activity;
import android.os.Bundle;

public class MainActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.login);
        Echo.on(this, R.id.username, R.id.password);
    }
}
