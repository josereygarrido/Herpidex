package org.herpidex.app;

import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.view.PixelCopy;
import android.view.View;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;

/** A picture of the screen, a file for the share sheet, and an email with a file attached. */
@CapacitorPlugin(name = "Tools")
public class ToolsPlugin extends Plugin {

    @PluginMethod
    public void shot(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            View v = getActivity().getWindow().getDecorView();
            if (v.getWidth() == 0 || v.getHeight() == 0) {
                call.reject("The screen is not ready");
                return;
            }
            Bitmap b = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
            try {
                PixelCopy.request(getActivity().getWindow(), b, result -> {
                    if (result != PixelCopy.SUCCESS) {
                        call.reject("Screenshot failed: " + result);
                        return;
                    }
                    ByteArrayOutputStream o = new ByteArrayOutputStream();
                    b.compress(Bitmap.CompressFormat.JPEG, 80, o);
                    b.recycle();
                    call.resolve(new JSObject().put("data", Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP)));
                }, new Handler(Looper.getMainLooper()));
            } catch (IllegalArgumentException e) {
                call.reject(e.getMessage());
            }
        });
    }

    private Intent sending(PluginCall call) throws Exception {
        String name = new File(call.getString("name", "herpidex.bin")).getName();
        File dir = new File(getContext().getCacheDir(), "shared");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new Exception("No room for the file");
        File f = new File(dir, name);
        try (FileOutputStream o = new FileOutputStream(f)) {
            o.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
        }
        Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
        Intent i = new Intent(Intent.ACTION_SEND).setType(call.getString("mime", "application/octet-stream"));
        i.putExtra(Intent.EXTRA_STREAM, u);
        i.setClipData(ClipData.newRawUri(name, u));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        return i;
    }

    @PluginMethod
    public void share(PluginCall call) {
        try {
            getActivity().startActivity(Intent.createChooser(sending(call), call.getString("name")));
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void mail(PluginCall call) {
        try {
            Intent i = sending(call);
            i.putExtra(Intent.EXTRA_EMAIL, new String[] { call.getString("to", "") });
            i.putExtra(Intent.EXTRA_SUBJECT, call.getString("subject", ""));
            i.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
            i.setSelector(new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:")));
            try {
                getActivity().startActivity(i);
            } catch (android.content.ActivityNotFoundException none) {
                i.setSelector(null);
                getActivity().startActivity(Intent.createChooser(i, call.getString("subject")));
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
