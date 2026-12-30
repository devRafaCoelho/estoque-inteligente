package br.com.estoqueinteligente.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DeviceSupportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
