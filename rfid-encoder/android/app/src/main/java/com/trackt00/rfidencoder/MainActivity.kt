package com.trackt00.rfidencoder

import android.os.Bundle
import android.view.KeyEvent
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.facebook.react.bridge.Arguments
import com.facebook.react.modules.core.DeviceEventManagerModule

class MainActivity : ReactActivity() {

    override fun getMainComponentName() = "TracktooRFIDEncoder"

    override fun createReactActivityDelegate(): ReactActivityDelegate =
        DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

    /**
     * Intercepts the Zebra EM45 RFID physical trigger button (keycode 280 = SYMBOL_TRIGGER_3).
     * Emits "ZebraRfidTrigger" events to the React Native JS layer.
     */
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == RFID_TRIGGER_KEYCODE) {
            emitTriggerEvent("TRIGGER_DOWN")
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == RFID_TRIGGER_KEYCODE) {
            emitTriggerEvent("TRIGGER_UP")
            return true
        }
        return super.onKeyUp(keyCode, event)
    }

    private fun emitTriggerEvent(type: String) {
        val ctx = reactInstanceManager.currentReactContext ?: return
        val params = Arguments.createMap().apply {
            putString("type", type)
            putDouble("timestamp", System.currentTimeMillis().toDouble())
        }
        ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("ZebraRfidTrigger", params)
    }

    companion object {
        // Zebra SYMBOL_TRIGGER_3 — physical RFID trigger on EM45
        // Verify on your specific device firmware with: adb logcat | grep KeyEvent
        private const val RFID_TRIGGER_KEYCODE = 280
    }
}
