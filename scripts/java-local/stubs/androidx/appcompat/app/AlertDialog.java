package androidx.appcompat.app;
import android.content.*;
public class AlertDialog extends android.app.Dialog { public AlertDialog(Context c){super(c);} public android.widget.Button getButton(int i){return null;}
 public static class Builder { public Builder(Context c){} public Builder setTitle(CharSequence s){return this;} public Builder setMessage(CharSequence s){return this;}
 public Builder setPositiveButton(int i,DialogInterface.OnClickListener l){return this;} public Builder setNegativeButton(int i,DialogInterface.OnClickListener l){return this;}
 public Builder setOnCancelListener(DialogInterface.OnCancelListener l){return this;} public AlertDialog show(){return null;} } }
