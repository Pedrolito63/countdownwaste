# Zebra RFID SDK AAR

Place the Zebra RFID SDK AAR file here before building.

## How to obtain the AAR

1. Go to https://developer.zebra.com/products/rfid/android-rfid-reader-sdk
2. Create a free account if needed
3. Download the latest **Android RFID Reader SDK** (version 2.0.4.177 or higher for EM45)
4. Extract the `.zip` and find `RFID_API3_SDK.aar` (or similar name)
5. Copy it to this `android/app/libs/` directory

## Supported devices

- Zebra EM45 RFID (Android 13/14) ← target device
- Zebra MC3390R / MC3390xR
- Zebra RFD8500 (Bluetooth)
- Zebra RFD40 / RFD40 Premium

## SDK version compatibility

| SDK version   | Android     | Notes                  |
|---------------|-------------|------------------------|
| 2.0.4.177+    | 13, 14      | EM45 support           |
| 2.0.2.94+     | 11, 12      |                        |
| 2.15.x        | 10+         | Legacy naming          |

## Gradle configuration (already set in build.gradle)

```groovy
dependencies {
    implementation fileTree(dir: 'libs', include: ['*.aar', '*.jar'])
}
```
