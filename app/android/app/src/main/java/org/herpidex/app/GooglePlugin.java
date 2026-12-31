package org.herpidex.app;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

/** Asks Google for a short-lived key to the app's own backup folder. Nothing here runs until the person signs in. */
@CapacitorPlugin(name = "Google")
public class GooglePlugin extends Plugin {

    private static final String FOLDER = "https://www.googleapis.com/auth/drive.appdata";
    private ActivityResultLauncher<IntentSenderRequest> screen;
    private PluginCall waiting;
    private String last = "";

    @Override
    public void load() {
        screen = bridge.registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), result -> {
            PluginCall call = waiting;
            waiting = null;
            if (call == null) return;
            try {
                give(call, Identity.getAuthorizationClient(getContext()).getAuthorizationResultFromIntent(result.getData()));
            } catch (Exception e) {
                refuse(call, e);
            }
        });
    }

    private void give(PluginCall call, AuthorizationResult r) {
        if (r.getAccessToken() == null) {
            call.reject("Google gave no access", "signin");
            return;
        }
        last = r.getAccessToken();
        call.resolve(new JSObject().put("token", last));
    }

    private void refuse(PluginCall call, Exception e) {
        int code = e instanceof ApiException ? ((ApiException) e).getStatusCode() : -1;
        if (code == CommonStatusCodes.CANCELED) call.reject("Sign-in was closed", "cancelled");
        else if (code == CommonStatusCodes.NETWORK_ERROR) call.reject("No connection to Google", "offline");
        else call.reject("Google sign-in failed: " + e.getMessage(), "google");
    }

    /** ask: whether Google may show its sign-in screen. old: a key that stopped working. */
    @PluginMethod
    public void token(PluginCall call) {
        String old = call.getString("old", "");
        if (old == null || old.isEmpty()) {
            authorize(call);
            return;
        }
        Identity.getAuthorizationClient(getContext())
            .clearToken(ClearTokenRequest.builder().setToken(old).build())
            .addOnCompleteListener(t -> authorize(call));
    }

    private void authorize(PluginCall call) {
        AuthorizationRequest q = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(FOLDER))).build();
        Identity.getAuthorizationClient(getContext())
            .authorize(q)
            .addOnSuccessListener(r -> {
                if (!r.hasResolution()) {
                    give(call, r);
                } else if (!Boolean.TRUE.equals(call.getBoolean("ask", false)) || r.getPendingIntent() == null) {
                    call.reject("Google asks you to sign in again", "signin");
                } else {
                    if (waiting != null) waiting.reject("Sign-in was closed", "cancelled");
                    waiting = call;
                    screen.launch(new IntentSenderRequest.Builder(r.getPendingIntent().getIntentSender()).build());
                }
            })
            .addOnFailureListener(e -> refuse(call, e));
    }

    /** Signing out drops the key held on this phone. */
    @PluginMethod
    public void forget(PluginCall call) {
        if (last.isEmpty()) {
            call.resolve();
            return;
        }
        Identity.getAuthorizationClient(getContext())
            .clearToken(ClearTokenRequest.builder().setToken(last).build())
            .addOnCompleteListener(t -> call.resolve());
        last = "";
    }
}
