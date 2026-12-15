package pt.ciphervault.auroravault;

import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/** Botão nas definições rápidas (puxar a barra de cima): bloqueia o cofre num toque; com o cofre fechado, abre a app. */
public class LockTileService extends TileService {

    @Override
    public void onStartListening() {
        update();
    }

    @Override
    public void onClick() {
        if (MainActivity.unlocked && MainActivity.lockNow()) {
            MainActivity.unlocked = false;
            update();
            return;
        }
        Intent i = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (i == null) return;
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (Build.VERSION.SDK_INT >= 34) {
            startActivityAndCollapse(PendingIntent.getActivity(this, 5, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        } else {
            startOld(i);
        }
    }

    @SuppressWarnings("deprecation")
    private void startOld(Intent i) {
        startActivityAndCollapse(i);
    }

    private void update() {
        Tile t = getQsTile();
        if (t == null) return;
        boolean open = MainActivity.unlocked;
        t.setState(open ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE);
        t.setLabel(getString(R.string.tile_label));
        t.setSubtitle(getString(open ? R.string.tile_open : R.string.tile_closed));
        t.setContentDescription(getString(open ? R.string.tile_open_desc : R.string.tile_closed_desc));
        t.setIcon(Icon.createWithResource(this, R.drawable.ic_tile_lock));
        t.updateTile();
    }

    /** Pede ao Android para voltar a desenhar o botão (cofre aberto/fechado). */
    static void refresh(Context c) {
        try {
            TileService.requestListeningState(c, new ComponentName(c, LockTileService.class));
        } catch (Exception ignored) {}
    }
}
