package pt.ciphervault.logintest;

import android.app.Activity;
import android.text.Editable;
import android.text.TextWatcher;
import android.widget.EditText;
import android.widget.TextView;

/** Mostra em texto o que está nos campos (as palavras-passe aparecem com pontos: o teste não as conseguia ler). */
final class Echo {

    private Echo() {}

    static void on(Activity a, int first, int second) {
        EditText x = a.findViewById(first), y = a.findViewById(second);
        TextView out = a.findViewById(R.id.echo);
        TextWatcher w = new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int i, int j, int k) {}

            @Override
            public void onTextChanged(CharSequence s, int i, int j, int k) {}

            @Override
            public void afterTextChanged(Editable e) {
                out.setText("[" + x.getText() + "][" + y.getText() + "]");
            }
        };
        x.addTextChangedListener(w);
        y.addTextChangedListener(w);
    }
}
