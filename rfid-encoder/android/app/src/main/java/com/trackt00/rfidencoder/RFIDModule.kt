package com.trackt00.rfidencoder

import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.zebra.rfid.api3.*

/**
 * React Native Native Module — Zebra RFID SDK API3
 *
 * Wraps the Zebra RFID SDK for the EM45 integrated UHF reader.
 * Connection transport: ENUM_TRANSPORT.RE_SERIAL (internal reader, not Bluetooth).
 *
 * Physical trigger: keycode 280 (SYMBOL_TRIGGER_3) is intercepted in MainActivity
 * and emitted to JS as "ZebraRfidTrigger" events.
 */
class RFIDModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext),
    RfidEventsListener,
    StatusListener {

    private var rfidReader: RFIDReader? = null
    private var readers: Readers? = null

    override fun getName() = "ZebraRfid"

    // ─────────────────────────────────────────────────────────
    // Connection
    // ─────────────────────────────────────────────────────────

    @ReactMethod
    fun connect(promise: Promise) {
        try {
            readers = Readers(reactContext, ENUM_TRANSPORT.RE_SERIAL)
            val availableReaders = readers!!.GetAvailableRFIDReaderList()

            if (availableReaders.isNullOrEmpty()) {
                promise.reject("NO_READER", "No RFID reader found")
                return
            }

            rfidReader = availableReaders[0].rfidReader
            rfidReader?.apply {
                connect()
                Events?.apply {
                    setHandlerInterface(this@RFIDModule)
                    setInventoryScanEvent(true)
                    setTagReadEvent(true)
                    setReaderDisconnectEvent(true)
                    setOperationEndSummaryEvent(true)
                }
                Config?.setTriggerMode(ENUM_TRIGGER_MODE.RFID_MODE, true)
            }

            emit("ZebraRfidStatus", mapOf("event" to "CONNECTED", "info" to availableReaders[0].name))
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("CONNECT_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun disconnect(promise: Promise) {
        try {
            rfidReader?.disconnect()
            rfidReader = null
            readers?.Dispose()
            readers = null
            emit("ZebraRfidStatus", mapOf("event" to "DISCONNECTED"))
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("DISCONNECT_ERROR", e.message, e)
        }
    }

    // ─────────────────────────────────────────────────────────
    // Inventory
    // ─────────────────────────────────────────────────────────

    @ReactMethod
    fun startInventory(promise: Promise) {
        try {
            rfidReader?.Actions?.Inventory?.perform()
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("INVENTORY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun stopInventory(promise: Promise) {
        try {
            rfidReader?.Actions?.Inventory?.stop()
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("STOP_ERROR", e.message, e)
        }
    }

    // ─────────────────────────────────────────────────────────
    // Tag Write (EPC bank + User Memory bank)
    // ─────────────────────────────────────────────────────────

    @ReactMethod
    fun writeTag(epcHex: String, userMemoryHex: String, promise: Promise) {
        try {
            val reader = rfidReader ?: throw Exception("Reader not connected")

            // Step 1: Perform a brief inventory to get the target tag's EPC/TID
            reader.Actions.Inventory.perform()
            Thread.sleep(400)
            reader.Actions.Inventory.stop()

            val tagData = TagData()

            // Step 2: Write EPC Memory Bank
            //   Offset 2 = skip PC word (word 0) and CRC word (word 1)
            val epcParams = TagAccess.WriteAccessParams().apply {
                accessPassword = 0
                memoryBank = MEMORY_BANK.MEMORY_BANK_EPC
                offset = 2
                writeData = epcHex
                writeDataLength = epcHex.length / 4
                writeRetries = 3
            }
            val epcResult = reader.Actions.TagAccess.writeWait(null, epcParams, null, tagData)

            if (epcResult != RFIDResults.RFID_API_SUCCESS) {
                throw Exception("EPC write failed: $epcResult")
            }

            // Step 3: Write User Memory Bank
            val userParams = TagAccess.WriteAccessParams().apply {
                accessPassword = 0
                memoryBank = MEMORY_BANK.MEMORY_BANK_USER
                offset = 0
                writeData = userMemoryHex
                writeDataLength = userMemoryHex.length / 4
                writeRetries = 3
            }
            val userResult = reader.Actions.TagAccess.writeWait(null, userParams, null, tagData)

            if (userResult != RFIDResults.RFID_API_SUCCESS) {
                throw Exception("User memory write failed: $userResult")
            }

            val resultMap = Arguments.createMap().apply {
                putString("epc", epcHex)
                putBoolean("success", true)
                putInt("wordsWritten", (epcHex.length + userMemoryHex.length) / 4)
            }
            promise.resolve(resultMap)

        } catch (e: Exception) {
            val errorMap = Arguments.createMap().apply {
                putString("epc", epcHex)
                putBoolean("success", false)
                putString("error", e.message)
            }
            emit("ZebraRfidError", mapOf("code" to "WRITE_FAILED", "message" to (e.message ?: "Unknown")))
            promise.reject("WRITE_ERROR", e.message, e)
        }
    }

    // ─────────────────────────────────────────────────────────
    // Tag Read
    // ─────────────────────────────────────────────────────────

    @ReactMethod
    fun readTag(targetEpc: String, promise: Promise) {
        try {
            val reader = rfidReader ?: throw Exception("Reader not connected")

            reader.Actions.Inventory.perform()
            Thread.sleep(400)
            reader.Actions.Inventory.stop()

            val tagData = TagData()

            val epcReadParams = TagAccess.ReadAccessParams().apply {
                memoryBank = MEMORY_BANK.MEMORY_BANK_EPC
                offset = 2
                count = 6  // 6 words = 12 bytes = 24 hex chars for SGTIN-96
            }
            reader.Actions.TagAccess.readWait(null, epcReadParams, null, tagData)

            val userReadParams = TagAccess.ReadAccessParams().apply {
                memoryBank = MEMORY_BANK.MEMORY_BANK_USER
                offset = 0
                count = 16  // 16 words = 32 bytes (full Trackt00 user memory payload)
            }
            reader.Actions.TagAccess.readWait(null, userReadParams, null, tagData)

            val resultMap = Arguments.createMap().apply {
                putString("epc", tagData.tagID ?: "")
                putString("epcMemory", tagData.memoryBankData ?: "")
                putString("userMemory", tagData.memoryBankData ?: "")
                putDouble("rssi", tagData.peakRSSI?.toDouble() ?: 0.0)
            }
            promise.resolve(resultMap)

        } catch (e: Exception) {
            promise.reject("READ_ERROR", e.message, e)
        }
    }

    // ─────────────────────────────────────────────────────────
    // RfidEventsListener callbacks
    // ─────────────────────────────────────────────────────────

    override fun eventReadNotify(e: RfidReadEvents) {
        val tags = rfidReader?.Actions?.getReadTags(100) ?: return
        for (tag in tags) {
            emit("ZebraRfidTag", mapOf(
                "epc" to (tag.tagID ?: ""),
                "rssi" to (tag.peakRSSI ?: 0),
                "seenCount" to (tag.tagSeenCount ?: 1),
                "tid" to (tag.tid ?: ""),
                "opStatus" to (tag.opStatus?.toString() ?: ""),
                "timestamp" to System.currentTimeMillis(),
            ))
        }
    }

    override fun eventStatusNotify(rfidStatusEvents: RfidStatusEvents) {
        val statusData = rfidStatusEvents.StatusEventData
        when (statusData?.statusEventType) {
            STATUS_EVENT_TYPE.DISCONNECTION_EVENT -> {
                emit("ZebraRfidStatus", mapOf("event" to "DISCONNECTED"))
            }
            STATUS_EVENT_TYPE.INVENTORY_START_EVENT -> {
                emit("ZebraRfidStatus", mapOf("event" to "INVENTORY_START"))
            }
            STATUS_EVENT_TYPE.INVENTORY_STOP_EVENT -> {
                emit("ZebraRfidStatus", mapOf("event" to "INVENTORY_STOP"))
            }
            else -> {}
        }
    }

    // ─────────────────────────────────────────────────────────
    // Event emission helpers
    // ─────────────────────────────────────────────────────────

    private fun emit(eventName: String, data: Map<String, Any>) {
        val params = Arguments.createMap()
        data.forEach { (k, v) ->
            when (v) {
                is String -> params.putString(k, v)
                is Int    -> params.putInt(k, v)
                is Long   -> params.putDouble(k, v.toDouble())
                is Double -> params.putDouble(k, v)
                is Boolean -> params.putBoolean(k, v)
                else      -> params.putString(k, v.toString())
            }
        }
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}
}
