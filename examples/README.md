# kubi-sdk examples

One short sample file per public member of `Kubi`. Each file is a single function that takes a connected `kubi`:

```js
// kubi.readPan()
export default async function (kubi) {
  const pan = await kubi.readPan();
  console.log(pan.value.toFixed(1));   // "29.2"
}
```

Copy the body of the function into your own code. The values in comments come from one device; yours will differ.

[日本語](./README.ja.md)

## Running them

```sh
pnpm demo
```

Then open `http://127.0.0.1:8571/examples/` in Chrome or Edge, press **connect**, and press 実行 (run) under any example. The output of `console.log` appears below the code. The page's labels are in Japanese.

Each example is shown in an editor, so you can change the code before running it:

- 実行 (run) runs the code as it is in the editor at that moment. Inside the editor, ⌘+Enter (Ctrl+Enter on Windows) does the same.
- 元に戻す (reset) puts the original code back. An example you have changed is marked 編集済み (edited).
- Your changes are not saved. Reloading the page restores every example.
- Tab indents. To leave the editor with the keyboard, press Esc and then Tab.

The code you type runs in the page itself, with access to the connected device. The page blocks requests to other sites, scripts from other sites and `eval`, but do not paste code whose origin you do not know.

The files import the library as `'kubi-sdk'`, as your application would. Inside this repository, `index.html` maps that name to the built package (`packages/js/dist`).

## Files

| Group | Files |
|---|---|
| Kubi | `forBrowser.js` `constructor.js` |
| Connection | `capabilities.js` `connectionState.js` `device.js` `bluetoothAvailability.js` `connect.js` `disconnect.js` `dispose.js` `onConnectionChange.js` `onBluetoothAvailabilityChange.js` |
| Servo (basic API) | `writePanGoal.js` `writeTiltGoal.js` `writePanSpeed.js` `writeTiltSpeed.js` `readPan.js` `readTilt.js` |
| Speed | `speed.js` |
| Status and device info | `readBatteryVoltage.js` `batteryStatus.js` `onBatteryStatusChange.js` `onServoFault.js` `buttonPressed.js` `onButtonChange.js` `readDeviceInfo.js` |
| Diagnostics | `onDiagnostic.js` |

Parameters, return values and failures of each member are in the [API reference](../docs/api.md). For a page that shows what is written to and read from the device, see the [demo](../demo/).
